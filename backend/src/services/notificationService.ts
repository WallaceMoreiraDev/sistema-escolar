import { PaginationMeta } from '@shared/types/api.types';
import {
  InboxNotificationsResponseDTO,
  NotificationPreferencesDTO,
  PushConfigStatusDTO,
  RegisterPushSubscriptionPayload,
  TestPushResultDTO,
  UpdateNotificationPreferencesPayload,
  WebPushPayloadDTO,
} from '@shared/types/notification.types';
import {
  NotificationPreferencesDTOConverter,
} from '../dtos/notificationDto';
import { NotificationRepository } from '../repositories/notificationRepository';
import {
  VapidCredentials,
  isAllowedPushEndpoint,
  sendWebPushNotification,
} from '../utils/webPushClient';
import { AppError } from '../utils/AppError';

/**
 * Camada de Serviço para gestão de assinaturas, preferências e teste Web Push do usuário autenticado.
 * Opera estritamente sob o contexto RLS do próprio usuário (sem `service_role`).
 */
export class NotificationService {
  constructor(private readonly repo: NotificationRepository) {}

  /**
   * Retorna o status de configuração Web Push, dispositivos ativos e preferências do usuário.
   */
  async getConfigStatus(
    userId: string,
    serverConfig: { configured: boolean; vapidPublicKey: string | null }
  ): Promise<PushConfigStatusDTO> {
    const [activeDevicesCount, rawPreferences] = await Promise.all([
      this.repo.countOwnSubscriptions(),
      this.repo.getOwnPreferences(userId),
    ]);

    return {
      configured: serverConfig.configured,
      vapidPublicKey: serverConfig.vapidPublicKey,
      activeDevicesCount,
      preferencias: NotificationPreferencesDTOConverter.toDTO(rawPreferences),
    };
  }

  /**
   * Valida o endpoint contra a allowlist anti-SSRF e persiste a assinatura Web Push via RPC atômica.
   */
  async registerSubscription(
    payload: RegisterPushSubscriptionPayload
  ): Promise<{ id: string }> {
    if (!isAllowedPushEndpoint(payload.endpoint)) {
      throw new AppError(
        'VALIDATION_ERROR',
        400,
        'O endpoint de push informado não pertence a um provedor oficial suportado.'
      );
    }

    const id = await this.repo.upsertSubscription(payload);
    return { id };
  }

  /**
   * Remove a assinatura Web Push correspondente ao endpoint do próprio usuário.
   */
  async deleteSubscription(endpoint: string): Promise<{ removed: boolean }> {
    const removed = await this.repo.deleteOwnSubscriptionByEndpoint(endpoint);
    return { removed };
  }

  /**
   * Atualiza parcialmente as preferências granulares de notificação preservando campos não informados.
   */
  async updatePreferences(
    userId: string,
    payload: UpdateNotificationPreferencesPayload
  ): Promise<NotificationPreferencesDTO> {
    const currentRaw = await this.repo.getOwnPreferences(userId);
    const current = NotificationPreferencesDTOConverter.toDTO(currentRaw);

    const updatedRaw = await this.repo.upsertOwnPreferences(userId, {
      novas_atividades: payload.novasAtividades ?? current.novasAtividades,
      avisos_gerais: payload.avisosGerais ?? current.avisosGerais,
      lembretes_vespera: payload.lembretesVespera ?? current.lembretesVespera,
      votacoes: payload.votacoes ?? current.votacoes,
      oportunidades: payload.oportunidades ?? current.oportunidades,
    });

    return NotificationPreferencesDTOConverter.toDTO(updatedRaw);
  }

  /**
   * Envia uma notificação de verificação exclusivamente para os dispositivos do próprio usuário autenticado,
   * removendo automaticamente assinaturas expiradas (`404`/`410`).
   */
  async sendTestPush(
    userId: string,
    vapid: VapidCredentials | null,
    endpoint?: string
  ): Promise<TestPushResultDTO> {
    if (!vapid) {
      throw new AppError(
        'BAD_REQUEST',
        400,
        'O serviço de notificações Web Push ainda não está configurado no servidor.'
      );
    }

    const subscriptions = await this.repo.listOwnSubscriptions(endpoint);
    if (subscriptions.length === 0) {
      return { sentCount: 0, expiredRemovedCount: 0 };
    }

    const payload: WebPushPayloadDTO = {
      title: 'Notificações ativadas no Prumo!',
      body: 'Este dispositivo está pronto para receber avisos, tarefas e lembretes escolares.',
      url: '/app/dashboard',
      tag: `teste-${userId}`,
      type: 'TESTE',
    };

    const results = await Promise.allSettled(
      subscriptions.map(async (sub) => {
        const res = await sendWebPushNotification(sub, payload, vapid, {
          ttl: 300,
          urgency: 'high',
        });
        return { id: sub.id, status: res.status };
      })
    );

    const sentIds: string[] = [];
    const expiredIds: string[] = [];

    for (const outcome of results) {
      if (outcome.status === 'fulfilled') {
        if (outcome.value.status === 'SENT') {
          sentIds.push(outcome.value.id);
        } else if (outcome.value.status === 'EXPIRED') {
          expiredIds.push(outcome.value.id);
        }
      }
    }

    await Promise.all([
      expiredIds.length > 0 ? this.repo.deleteSubscriptionsByIds(expiredIds) : Promise.resolve(),
      sentIds.length > 0 ? this.repo.touchSubscriptionsLastUsed(sentIds) : Promise.resolve(),
    ]);

    return {
      sentCount: sentIds.length,
      expiredRemovedCount: expiredIds.length,
    };
  }

  /**
   * Lista o histórico paginado de notificações in-app do usuário autenticado.
   */
  async listInbox(
    userId: string,
    page: number,
    limit: number
  ): Promise<{
    data: InboxNotificationsResponseDTO;
    pagination: PaginationMeta;
  }> {
    const result = await this.repo.listInboxNotifications(userId, page, limit);
    const totalPages = Math.max(1, Math.ceil(result.total / limit));

    return {
      data: {
        items: result.items,
        unreadCount: result.unreadCount,
      },
      pagination: {
        page,
        limit,
        total: result.total,
        totalPages,
      },
    };
  }

  /**
   * Marca uma notificação individual do Inbox como lida (lança 404 caso não pertença ao usuário).
   */
  async markInboxAsRead(userId: string, notificationId: string): Promise<{ read: boolean }> {
    const updated = await this.repo.markInboxNotificationAsRead(userId, notificationId);
    if (!updated) {
      throw new AppError('NOT_FOUND', 404, 'Notificação não encontrada.');
    }
    return { read: true };
  }

  /**
   * Marca todas as notificações não lidas do usuário como lidas.
   */
  async markAllInboxAsRead(userId: string): Promise<{ markedCount: number }> {
    const markedCount = await this.repo.markAllInboxNotificationsAsRead(userId);
    return { markedCount };
  }
}
