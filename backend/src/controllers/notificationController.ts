import { Context } from 'hono';
import {
  ApiResponse,
  DeletePushSubscriptionPayload,
  InboxNotificationsResponseDTO,
  NotificationPreferencesDTO,
  PushConfigStatusDTO,
  RegisterPushSubscriptionPayload,
  TestPushPayload,
  TestPushResultDTO,
  UpdateNotificationPreferencesPayload,
} from '@shared/types';
import {
  ListInboxNotificationsQuery,
  NotificationIdParam,
} from '@shared/schemas/notificationSchema';
import { validateEnv } from '../env';
import { NotificationRepository } from '../repositories/notificationRepository';
import { NotificationService } from '../services/notificationService';
import {
  extractVapidCredentials,
  isWebPushConfigured,
} from '../services/pushDispatcherService';

export class NotificationController {
  /**
   * GET /api/notificacoes/config
   * Retorna status de configuração VAPID, quantidade de dispositivos ativos e preferências do usuário.
   */
  static async getConfig(c: Context) {
    const supabase = c.get('supabase');
    const user = c.get('user');
    const env = validateEnv(c.env);

    const repo = new NotificationRepository(supabase);
    const service = new NotificationService(repo);

    const configured = isWebPushConfigured(env);
    const status = await service.getConfigStatus(user.id, {
      configured,
      vapidPublicKey: env.VAPID_PUBLIC_KEY ?? null,
    });

    const response: ApiResponse<PushConfigStatusDTO> = {
      success: true,
      data: status,
    };

    return c.json(response, 200);
  }

  /**
   * POST /api/notificacoes/subscriptions
   * Registra ou atualiza a assinatura Web Push do dispositivo do usuário autenticado.
   */
  static async registerSubscription(c: Context) {
    const supabase = c.get('supabase');
    const body = c.get('validBody') as RegisterPushSubscriptionPayload;

    const repo = new NotificationRepository(supabase);
    const service = new NotificationService(repo);

    const result = await service.registerSubscription(body);

    const response: ApiResponse<{ id: string }> = {
      success: true,
      data: result,
    };

    return c.json(response, 201);
  }

  /**
   * DELETE /api/notificacoes/subscriptions
   * Remove a assinatura Web Push do dispositivo informado (restrita ao próprio usuário via RLS).
   */
  static async deleteSubscription(c: Context) {
    const supabase = c.get('supabase');
    const body = c.get('validBody') as DeletePushSubscriptionPayload;

    const repo = new NotificationRepository(supabase);
    const service = new NotificationService(repo);

    const result = await service.deleteSubscription(body.endpoint);

    const response: ApiResponse<{ removed: boolean }> = {
      success: true,
      data: result,
    };

    return c.json(response, 200);
  }

  /**
   * PATCH /api/notificacoes/preferencias
   * Atualiza parcialmente as preferências granulares de notificação do usuário.
   */
  static async updatePreferences(c: Context) {
    const supabase = c.get('supabase');
    const user = c.get('user');
    const body = c.get('validBody') as UpdateNotificationPreferencesPayload;

    const repo = new NotificationRepository(supabase);
    const service = new NotificationService(repo);

    const updated = await service.updatePreferences(user.id, body);

    const response: ApiResponse<NotificationPreferencesDTO> = {
      success: true,
      data: updated,
    };

    return c.json(response, 200);
  }

  /**
   * POST /api/notificacoes/teste
   * Envia uma notificação Web Push de verificação exclusivamente para os dispositivos do próprio usuário.
   */
  static async sendTest(c: Context) {
    const supabase = c.get('supabase');
    const user = c.get('user');
    const body = (c.get('validBody') as TestPushPayload) || {};
    const env = validateEnv(c.env);

    const repo = new NotificationRepository(supabase);
    const service = new NotificationService(repo);

    const vapid = extractVapidCredentials(env);
    const result = await service.sendTestPush(user.id, vapid, body.endpoint);

    const response: ApiResponse<TestPushResultDTO> = {
      success: true,
      data: result,
    };

    return c.json(response, 200);
  }

  /**
   * GET /api/notificacoes
   * Lista o histórico paginado de notificações in-app do usuário autenticado.
   */
  static async listInbox(c: Context) {
    const supabase = c.get('supabase');
    const user = c.get('user');
    const { page, limit } = c.get('validQuery') as ListInboxNotificationsQuery;

    const repo = new NotificationRepository(supabase);
    const service = new NotificationService(repo);

    const result = await service.listInbox(user.id, page, limit);

    const response: ApiResponse<InboxNotificationsResponseDTO> = {
      success: true,
      data: result.data,
      meta: {
        pagination: result.pagination,
      },
    };

    return c.json(response, 200);
  }

  /**
   * PATCH /api/notificacoes/:id/lida
   * Marca uma notificação específica do usuário como lida.
   */
  static async markAsRead(c: Context) {
    const supabase = c.get('supabase');
    const user = c.get('user');
    const { id } = c.get('validParams') as NotificationIdParam;

    const repo = new NotificationRepository(supabase);
    const service = new NotificationService(repo);

    const result = await service.markInboxAsRead(user.id, id);

    const response: ApiResponse<{ read: boolean }> = {
      success: true,
      data: result,
    };

    return c.json(response, 200);
  }

  /**
   * PATCH /api/notificacoes/ler-todas
   * Marca todas as notificações não lidas do usuário como lidas.
   */
  static async markAllAsRead(c: Context) {
    const supabase = c.get('supabase');
    const user = c.get('user');

    const repo = new NotificationRepository(supabase);
    const service = new NotificationService(repo);

    const result = await service.markAllInboxAsRead(user.id);

    const response: ApiResponse<{ markedCount: number }> = {
      success: true,
      data: result,
    };

    return c.json(response, 200);
  }
}
