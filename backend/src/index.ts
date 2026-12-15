import { Hono } from "hono";
import { logger } from "hono/logger";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";
import { createClient } from "@supabase/supabase-js";
import { Database } from "@shared/types/database.types";
import { errorHandler } from "./middlewares/errorMiddleware";
import { Variables } from "./middlewares/authMiddleware";
import { EnvConfig, validateEnv } from "./env";
import { userRoutes } from "./routes/userRoutes";
import { noticeRoutes } from "./routes/noticeRoutes";
import { classRoutes } from "./routes/classRoutes";
import { eventRoutes } from "./routes/eventRoutes";
import { linkRoutes } from "./routes/linkRoutes";
import { adminRoutes } from "./routes/adminRoutes";
import { fundingRoutes } from "./routes/fundingRoutes";
import { notificationRoutes } from "./routes/notificationRoutes";
import { announcementRoutes } from "./routes/announcementRoutes";
import { gremioRoutes } from "./routes/gremioRoutes";
import { EventRepository } from "./repositories/eventRepository";
import { UserRepository } from "./repositories/userRepository";
import { EventService } from "./services/eventService";
import { PushDispatcherService } from "./services/pushDispatcherService";

const CRON_ATTACHMENT_PURGE = "0 6 * * *";
const CRON_EVE_REMINDERS = "0 22 * * *";

/**
 * Extrai metadados seguros de erro (inclusive objetos `PostgrestError` do Supabase que não estendem `Error`)
 * para registro estruturado nos logs de cron, sem expor dados sensíveis ou stack traces longos.
 */
function extractSafeErrorMeta(error: unknown): {
  errorName: string;
  errorCode?: string;
  errorMessage?: string;
} {
  if (error instanceof Error) {
    return {
      errorName: error.name || "Error",
      errorMessage: error.message ? error.message.slice(0, 300) : undefined,
    };
  }

  if (typeof error === "object" && error !== null) {
    const record = error as Record<string, unknown>;
    const name = typeof record.name === "string" && record.name ? record.name : "NonErrorException";
    const code = typeof record.code === "string" && record.code ? record.code : undefined;
    const message =
      typeof record.message === "string" && record.message
        ? record.message.slice(0, 300)
        : undefined;

    return {
      errorName: name,
      ...(code ? { errorCode: code } : {}),
      ...(message ? { errorMessage: message } : {}),
    };
  }

  return { errorName: "UnknownError" };
}

// Define the Bindings (Env Vars) and Variables (Context State) for the app
type AppBindings = {
  Bindings: EnvConfig;
  Variables: Variables;
};

const app = new Hono<AppBindings>();

// Setup Global Middlewares
app.use("*", logger());
app.use("*", secureHeaders());
app.use("*", cors());

// Setup Global Error Handler
app.onError(errorHandler);

// Public Health Check Route
app.get("/", (c) => {
  return c.json({ success: true, message: "Backend is running and healthy!" });
});

app.get("/health", (c) => {
  return c.json({ success: true, message: "Backend is running and healthy!" });
});

// Register Route Groups
app.route("/api/me", userRoutes);
app.route("/api/avisos", noticeRoutes);
app.route("/api/turmas/eventos", eventRoutes);
app.route("/api/turmas/links", linkRoutes);
app.route("/api/turmas", classRoutes);
app.route("/api/admin", adminRoutes);
app.route("/api/financiamento", fundingRoutes);
app.route("/api/notificacoes", notificationRoutes);
app.route("/api/comunicados-ativos", announcementRoutes);
app.route("/api/gremio", gremioRoutes);

/**
 * Executa a rotina agendada diária de manutenção e auto-expurgo multi-bucket de anexos (06:00 UTC / 03:00 BRT).
 *
 * JUSTIFICATIVA DE USO DE `SUPABASE_SERVICE_ROLE_KEY` (GEMINI.md Seção 2):
 * Este background job não possui contexto de sessão HTTP de usuário autenticado.
 * A Service Role Key é instanciada EXCLUSIVAMENTE dentro deste handler `scheduled` para:
 * 1) invocar a RPC `expurgar_anexos_sistema()` (que remove anexos de eventos expirados > 7 dias
 *    e drena a fila anti-órfãos `storage_deletion_queue`), e
 * 2) remover fisicamente os objetos retornados nos buckets privados (`eventos-anexos`, `mural-anexos`).
 * Jamais deve ser utilizada em rotas HTTP de clientes.
 */
async function runScheduledAttachmentPurge(
  controller: ScheduledController,
  env: EnvConfig
): Promise<void> {
  let parsedEnv: EnvConfig;
  try {
    parsedEnv = validateEnv(env);
  } catch {
    console.warn(
      JSON.stringify({
        event: "cron_expurgo_anexos_skipped",
        reason: "INVALID_ENV_CONFIG",
        cron: controller.cron,
      })
    );
    return;
  }

  if (!parsedEnv.SUPABASE_SERVICE_ROLE_KEY) {
    console.warn(
      JSON.stringify({
        event: "cron_expurgo_anexos_skipped",
        reason: "MISSING_SERVICE_ROLE_KEY",
        cron: controller.cron,
      })
    );
    return;
  }

  try {
    const adminSupabase = createClient<Database>(
      parsedEnv.SUPABASE_URL,
      parsedEnv.SUPABASE_SERVICE_ROLE_KEY,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );

    const eventRepo = new EventRepository(adminSupabase);
    const userRepo = new UserRepository(adminSupabase);
    const eventService = new EventService(eventRepo, userRepo);

    const result = await eventService.expurgateOldAttachments();

    let purgedNotificationsCount = 0;
    try {
      const { data: purgedCount } = await adminSupabase.rpc('expurgar_notificacoes_antigas');
      purgedNotificationsCount = typeof purgedCount === 'number' ? purgedCount : 0;
    } catch (inboxPurgeError) {
      console.error(
        JSON.stringify({
          event: "cron_expurgo_notificacoes_failed",
          cron: controller.cron,
          ...extractSafeErrorMeta(inboxPurgeError),
        })
      );
    }

    console.info(
      JSON.stringify({
        event: "cron_expurgo_anexos_completed",
        cron: controller.cron,
        expurgatedCount: result.expurgatedCount,
        byBucket: result.byBucket,
        purgedNotificationsCount,
      })
    );
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "cron_expurgo_anexos_failed",
        cron: controller.cron,
        ...extractSafeErrorMeta(error),
      })
    );
  }
}

/**
 * Executa a rotina agendada diária de lembretes de véspera via Web Push (22:00 UTC / 19:00 BRT).
 *
 * JUSTIFICATIVA DE USO DE `SUPABASE_SERVICE_ROLE_KEY` (GEMINI.md Seção 2):
 * Este background job consulta eventos do dia seguinte, reserva idempotência em
 * `notificacao_lembretes_enviados` e invoca a RPC interna `buscar_subscriptions_evento`
 * sem contexto HTTP de usuário, jamais expondo dados ou chaves de terceiros.
 */
async function runScheduledEveReminders(
  controller: ScheduledController,
  env: EnvConfig
): Promise<void> {
  let parsedEnv: EnvConfig;
  try {
    parsedEnv = validateEnv(env);
  } catch {
    console.warn(
      JSON.stringify({
        event: "cron_lembretes_vespera_skipped",
        reason: "INVALID_ENV_CONFIG",
        cron: controller.cron,
      })
    );
    return;
  }

  const dispatcher = PushDispatcherService.fromEnv(parsedEnv);
  if (!dispatcher) {
    console.warn(
      JSON.stringify({
        event: "cron_lembretes_vespera_skipped",
        reason: "MISSING_PUSH_OR_SERVICE_ROLE_CONFIG",
        cron: controller.cron,
      })
    );
    return;
  }

  try {
    const stats = await dispatcher.dispatchEveReminders();

    console.info(
      JSON.stringify({
        event: "cron_lembretes_vespera_completed",
        cron: controller.cron,
        eventsChecked: stats.eventsChecked,
        remindersSent: stats.remindersSent,
        expiredCleaned: stats.expiredCleaned,
      })
    );
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "cron_lembretes_vespera_failed",
        cron: controller.cron,
        ...extractSafeErrorMeta(error),
      })
    );
  }
}

export default {
  fetch: app.fetch,
  async scheduled(
    controller: ScheduledController,
    env: EnvConfig,
    ctx: ExecutionContext
  ): Promise<void> {
    if (controller.cron === CRON_ATTACHMENT_PURGE) {
      ctx.waitUntil(runScheduledAttachmentPurge(controller, env));
      return;
    }

    if (controller.cron === CRON_EVE_REMINDERS) {
      ctx.waitUntil(runScheduledEveReminders(controller, env));
      return;
    }

    console.warn(
      JSON.stringify({
        event: "cron_unknown_schedule",
        cron: controller.cron,
      })
    );
  },
};
