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
import { EventRepository } from "./repositories/eventRepository";
import { UserRepository } from "./repositories/userRepository";
import { EventService } from "./services/eventService";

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

/**
 * Executa a rotina agendada diária de manutenção e auto-expurgo multi-bucket de anexos.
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

    console.info(
      JSON.stringify({
        event: "cron_expurgo_anexos_completed",
        cron: controller.cron,
        expurgatedCount: result.expurgatedCount,
        byBucket: result.byBucket,
      })
    );
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "cron_expurgo_anexos_failed",
        cron: controller.cron,
        errorName: error instanceof Error ? error.name : "UnknownError",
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
    ctx.waitUntil(runScheduledAttachmentPurge(controller, env));
  },
};
