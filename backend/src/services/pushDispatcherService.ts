import { createClient } from '@supabase/supabase-js';
import { Database } from '@shared/types/database.types';
import { WebPushPayloadDTO } from '@shared/types/notification.types';
import { EnvConfig } from '../env';
import {
  DispatchSubscriptionTarget,
  NotificationRepository,
} from '../repositories/notificationRepository';
import {
  VapidCredentials,
  sendWebPushNotification,
} from '../utils/webPushClient';

/** Concorrência máxima por lote para respeitar os limites de subrequests do Cloudflare Workers. */
const DISPATCH_BATCH_SIZE = 10;

export interface BatchDispatchStats {
  sentCount: number;
  expiredRemovedCount: number;
  failedCount: number;
}

export interface EveReminderJobStats {
  eventsChecked: number;
  remindersSent: number;
  expiredCleaned: number;
}

/**
 * Formata uma data ISO UTC no fuso oficial de exibição escolar (`America/Sao_Paulo`)
 * como `dd/MM às HH:mm`.
 */
function formatDateTimeBRT(isoDate: string): string {
  try {
    const date = new Date(isoDate);
    const datePart = new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      day: '2-digit',
      month: '2-digit',
    }).format(date);
    const timePart = new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
    return `${datePart} às ${timePart}`;
  } catch {
    return '';
  }
}

/**
 * Formata apenas o horário (`HH:mm`) em `America/Sao_Paulo`.
 */
function formatTimeBRT(isoDate: string): string {
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date(isoDate));
  } catch {
    return '';
  }
}

/**
 * Normaliza espaços em branco e trunca textos de notificação com reticências.
 */
function truncateText(value: string, maxLength: number): string {
  const normalized = value.replace(/\s+/g, ' ').trim();
  if (normalized.length <= maxLength) {
    return normalized;
  }
  return `${normalized.slice(0, Math.max(1, maxLength - 3)).trim()}...`;
}

/**
 * Retorna o rótulo concordado em gênero para o título de novas atividades.
 */
function formatEventCategoryPrefix(categoria: string): string {
  switch (categoria) {
    case 'Prova':
      return 'Nova Prova';
    case 'Trabalho':
      return 'Novo Trabalho';
    case 'Tarefa':
      return 'Nova Tarefa';
    case 'Aviso':
      return 'Novo Aviso';
    default:
      return 'Nova Atividade';
  }
}

/**
 * Extrai credenciais VAPID válidas do ambiente, retornando `null` se incompletas.
 */
export function extractVapidCredentials(env: EnvConfig): VapidCredentials | null {
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY || !env.VAPID_SUBJECT) {
    return null;
  }
  return {
    publicKey: env.VAPID_PUBLIC_KEY,
    privateKey: env.VAPID_PRIVATE_KEY,
    subject: env.VAPID_SUBJECT,
  };
}

/**
 * Verifica se o ambiente possui todas as variáveis necessárias para envio de Web Push em background.
 */
export function isWebPushConfigured(env: EnvConfig): boolean {
  return Boolean(
    env.SUPABASE_URL &&
      env.SUPABASE_SERVICE_ROLE_KEY &&
      env.VAPID_PUBLIC_KEY &&
      env.VAPID_PRIVATE_KEY &&
      env.VAPID_SUBJECT
  );
}

/**
 * Serviço de despacho assíncrono em lotes para notificações Web Push.
 *
 * JUSTIFICATIVA DE USO DE `SUPABASE_SERVICE_ROLE_KEY` (GEMINI.md Seção 2):
 * Este serviço executa EXCLUSIVAMENTE em background (`executionCtx.waitUntil` e Cron Trigger `scheduled`)
 * para invocar as RPCs internas `buscar_subscriptions_evento` e `buscar_subscriptions_aviso_geral`
 * e despachar mensagens criptografadas. Nenhum dado ou chave de outros usuários é exposto em respostas HTTP.
 */
export class PushDispatcherService {
  constructor(
    private readonly repo: NotificationRepository,
    private readonly vapid: VapidCredentials
  ) {}

  /**
   * Instancia o `PushDispatcherService` com cliente administrativo dedicado a background jobs.
   * Retorna `null` caso as chaves VAPID ou `SUPABASE_SERVICE_ROLE_KEY` não estejam configuradas.
   */
  static fromEnv(env: EnvConfig): PushDispatcherService | null {
    const vapid = extractVapidCredentials(env);
    if (!vapid || !env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
      return null;
    }

    const adminSupabase = createClient<Database>(
      env.SUPABASE_URL,
      env.SUPABASE_SERVICE_ROLE_KEY,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );

    const repo = new NotificationRepository(adminSupabase);
    return new PushDispatcherService(repo, vapid);
  }

  /**
   * Envia um payload Web Push em lotes de concorrência limitada (`DISPATCH_BATCH_SIZE`),
   * limpando automaticamente subscriptions expiradas (`404`/`410`) e atualizando `last_used_at`.
   */
  async dispatchBatch(
    targets: DispatchSubscriptionTarget[],
    payload: WebPushPayloadDTO,
    urgency: 'normal' | 'high' = 'normal'
  ): Promise<BatchDispatchStats> {
    if (targets.length === 0) {
      return { sentCount: 0, expiredRemovedCount: 0, failedCount: 0 };
    }

    const sentIds: string[] = [];
    const expiredIds: string[] = [];
    let failedCount = 0;

    for (let i = 0; i < targets.length; i += DISPATCH_BATCH_SIZE) {
      const batch = targets.slice(i, i + DISPATCH_BATCH_SIZE);
      const settled = await Promise.allSettled(
        batch.map(async (target) => {
          const result = await sendWebPushNotification(
            {
              endpoint: target.endpoint,
              p256dh: target.p256dh,
              auth: target.auth,
            },
            payload,
            this.vapid,
            { ttl: 86400, urgency }
          );
          return { id: target.subscription_id, status: result.status };
        })
      );

      for (const outcome of settled) {
        if (outcome.status === 'fulfilled') {
          if (outcome.value.status === 'SENT') {
            sentIds.push(outcome.value.id);
          } else if (outcome.value.status === 'EXPIRED') {
            expiredIds.push(outcome.value.id);
          } else {
            failedCount++;
          }
        } else {
          failedCount++;
        }
      }
    }

    try {
      await Promise.all([
        expiredIds.length > 0 ? this.repo.deleteSubscriptionsByIds(expiredIds) : Promise.resolve(),
        sentIds.length > 0 ? this.repo.touchSubscriptionsLastUsed(sentIds) : Promise.resolve(),
      ]);
    } catch {
      // Falhas de limpeza em background não devem propagar exceções não tratadas
    }

    return {
      sentCount: sentIds.length,
      expiredRemovedCount: expiredIds.length,
      failedCount,
    };
  }

  /**
   * Despacha notificação de nova atividade da turma para os destinatários segmentados.
   */
  async dispatchNewEventNotification(
    event: {
      id: string;
      turma_id: string;
      materia: string;
      categoria: string;
      data_hora_limite: string;
      descricao: string | null;
      grupo_destinatario: string;
    },
    autorId: string
  ): Promise<BatchDispatchStats> {
    const prefix = formatEventCategoryPrefix(event.categoria);
    const title = truncateText(`${prefix}: ${event.materia}`, 80);
    const formattedLimit = formatDateTimeBRT(event.data_hora_limite);
    const summaryPrefix = formattedLimit ? `Entrega em ${formattedLimit}` : 'Nova atividade publicada';
    const rawBody = event.descricao
      ? `${summaryPrefix} — ${event.descricao}`
      : summaryPrefix;
    const body = truncateText(rawBody, 140);
    const url = `/app/minha-turma/evento/${event.id}`;

    // Grava no Inbox in-app de todos os alunos elegíveis (independente de Web Push)
    try {
      await this.repo.createEventInboxNotifications({
        turmaId: event.turma_id,
        grupoDestinatario: event.grupo_destinatario || 'TODOS',
        tipo: 'NOVA_ATIVIDADE',
        titulo: title,
        mensagem: body,
        urlDestino: url,
        autorId,
        eventoId: event.id,
      });
    } catch {
      // Falha ao gravar Inbox não deve interromper o disparo de Web Push
    }

    const targets = await this.repo.findEventSubscriptions({
      turmaId: event.turma_id,
      grupoDestinatario: event.grupo_destinatario || 'TODOS',
      tipo: 'NOVA_ATIVIDADE',
      eventoId: event.id,
      autorId,
    });

    if (targets.length === 0) {
      return { sentCount: 0, expiredRemovedCount: 0, failedCount: 0 };
    }

    const payload: WebPushPayloadDTO = {
      title,
      body,
      url,
      tag: `evento-${event.id}`,
      type: 'NOVA_ATIVIDADE',
    };

    return this.dispatchBatch(targets, payload, 'normal');
  }

  /**
   * Despacha Web Push best-effort para membros da turma após virada de ciclo,
   * retomada ou troca de liderança (o registro no Inbox já é feito pela RPC no banco).
   */
  async dispatchClassCycleUpdate(params: {
    turmaId: string;
    title: string;
    body: string;
    url?: string;
    autorId?: string | null;
    novoLiderId?: string | null;
  }): Promise<BatchDispatchStats> {
    const targets = await this.repo.findClassCycleSubscriptions(
      params.turmaId,
      params.autorId ?? null
    );

    if (targets.length === 0) {
      return { sentCount: 0, expiredRemovedCount: 0, failedCount: 0 };
    }

    const defaultUrl = params.url || '/app/minha-turma';

    if (params.novoLiderId) {
      const leaderTargets = targets.filter((t) => t.user_id === params.novoLiderId);
      const memberTargets = targets.filter((t) => t.user_id !== params.novoLiderId);

      const [leaderStats, memberStats] = await Promise.all([
        leaderTargets.length > 0
          ? this.dispatchBatch(
              leaderTargets,
              {
                title: 'Você assumiu a liderança da turma',
                body: 'Acesse o Painel Turma para gerenciar eventos, links e membros.',
                url: '/app/painel-turma',
                tag: `ciclo-${params.turmaId}`,
                type: 'SISTEMA',
              },
              'normal'
            )
          : Promise.resolve({ sentCount: 0, expiredRemovedCount: 0, failedCount: 0 }),
        memberTargets.length > 0
          ? this.dispatchBatch(
              memberTargets,
              {
                title: truncateText(params.title, 80),
                body: truncateText(params.body, 140),
                url: defaultUrl,
                tag: `ciclo-${params.turmaId}`,
                type: 'SISTEMA',
              },
              'normal'
            )
          : Promise.resolve({ sentCount: 0, expiredRemovedCount: 0, failedCount: 0 }),
      ]);

      return {
        sentCount: leaderStats.sentCount + memberStats.sentCount,
        expiredRemovedCount: leaderStats.expiredRemovedCount + memberStats.expiredRemovedCount,
        failedCount: leaderStats.failedCount + memberStats.failedCount,
      };
    }

    const payload: WebPushPayloadDTO = {
      title: truncateText(params.title, 80),
      body: truncateText(params.body, 140),
      url: defaultUrl,
      tag: `ciclo-${params.turmaId}`,
      type: 'SISTEMA',
    };

    return this.dispatchBatch(targets, payload, 'normal');
  }

  /**
   * Despacha notificação de novo aviso institucional do Mural Geral.
   */
  async dispatchNewNoticeNotification(
    notice: {
      id: string;
      titulo: string;
      mensagem: string;
      remetente: string;
      badge_destaque: string;
    },
    autorId: string
  ): Promise<BatchDispatchStats> {
    const isUrgent = notice.badge_destaque === 'Urgente';
    const titlePrefix = isUrgent ? '[Urgente] ' : '';
    const title = truncateText(`${titlePrefix}${notice.titulo}`, 90);
    const body = truncateText(`${notice.remetente} — ${notice.mensagem}`, 150);
    const url = `/app/mural/aviso/${notice.id}`;

    // Grava no Inbox in-app de todos os usuários elegíveis (independente de Web Push)
    try {
      await this.repo.createGeneralNoticeInboxNotifications({
        titulo: title,
        mensagem: body,
        urlDestino: url,
        autorId,
      });
    } catch {
      // Falha ao gravar Inbox não deve interromper o disparo de Web Push
    }

    const targets = await this.repo.findGeneralNoticeSubscriptions(autorId);

    if (targets.length === 0) {
      return { sentCount: 0, expiredRemovedCount: 0, failedCount: 0 };
    }

    const payload: WebPushPayloadDTO = {
      title,
      body,
      url,
      tag: `aviso-${notice.id}`,
      type: 'AVISO_GERAL',
    };

    return this.dispatchBatch(targets, payload, isUrgent ? 'high' : 'normal');
  }

  /**
   * Executa a rotina idempotente de lembretes de véspera (eventos entre +2h e +28h).
   * Reserva atomicamente cada evento em `notificacao_lembretes_enviados` antes de enviar,
   * ignorando alunos que já marcaram a atividade como concluída no checklist pessoal.
   */
  async dispatchEveReminders(): Promise<EveReminderJobStats> {
    const nowMs = Date.now();
    const minIso = new Date(nowMs + 2 * 60 * 60 * 1000).toISOString();
    const maxIso = new Date(nowMs + 28 * 60 * 60 * 1000).toISOString();

    const upcomingEvents = await this.repo.findUpcomingEventsForEveReminder(minIso, maxIso);

    let remindersSent = 0;
    let expiredCleaned = 0;

    for (const event of upcomingEvents) {
      const reservation = await this.repo.reserveEveReminder(event.id);
      if (!reservation.reserved || !reservation.reminderId) {
        continue;
      }

      const timePart = formatTimeBRT(event.data_hora_limite);
      const timeLabel = timePart ? `prazo às ${timePart}` : 'prazo amanhã';
      const rawBody = event.descricao
        ? `${event.categoria} — ${timeLabel}. ${event.descricao}`
        : `${event.categoria} — ${timeLabel}.`;
      const title = truncateText(`Lembrete de amanhã: ${event.materia}`, 85);
      const body = truncateText(rawBody, 145);
      const url = `/app/minha-turma/evento/${event.id}`;

      try {
        await this.repo.createEventInboxNotifications({
          turmaId: event.turma_id,
          grupoDestinatario: event.grupo_destinatario || 'TODOS',
          tipo: 'LEMBRETE_VESPERA',
          titulo: title,
          mensagem: body,
          urlDestino: url,
          autorId: null,
          eventoId: event.id,
        });
      } catch {
        // Falha ao gravar Inbox não deve interromper os lembretes Push
      }

      const targets = await this.repo.findEventSubscriptions({
        turmaId: event.turma_id,
        grupoDestinatario: event.grupo_destinatario || 'TODOS',
        tipo: 'LEMBRETE_VESPERA',
        eventoId: event.id,
        autorId: null,
      });

      if (targets.length === 0) {
        continue;
      }

      const payload: WebPushPayloadDTO = {
        title,
        body,
        url,
        tag: `lembrete-${event.id}`,
        type: 'LEMBRETE_VESPERA',
      };

      const stats = await this.dispatchBatch(targets, payload, 'normal');
      remindersSent += stats.sentCount;
      expiredCleaned += stats.expiredRemovedCount;

      if (stats.sentCount > 0) {
        await this.repo.updateEveReminderCount(reservation.reminderId, stats.sentCount);
      }
    }

    return {
      eventsChecked: upcomingEvents.length,
      remindersSent,
      expiredCleaned,
    };
  }
}
