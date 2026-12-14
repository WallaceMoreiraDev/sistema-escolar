import type {
  ApiErrorResponse,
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
import { ApiError } from '@/utils/apiError';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

async function parseErrorResponse(res: Response): Promise<never> {
  const errorData = (await res.json().catch(() => null)) as ApiErrorResponse | null;
  throw new ApiError(
    errorData?.code || 'UNKNOWN_ERROR',
    res.status,
    errorData?.details,
    errorData?.message
  );
}

/**
 * Cliente HTTP da feature de Notificações Web Push e Preferências Granulares.
 * Todas as rotas passam exclusivamente pelo BFF Node.js/Workers com Bearer JWT.
 */
export const notificationApi = {
  /**
   * Consulta o status de configuração Web Push, chave pública VAPID e preferências do usuário.
   * Rota: GET /api/notificacoes/config
   */
  async getConfig(token: string): Promise<ApiResponse<PushConfigStatusDTO>> {
    const res = await fetch(`${API_URL}/api/notificacoes/config`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) {
      await parseErrorResponse(res);
    }

    return (await res.json()) as ApiResponse<PushConfigStatusDTO>;
  },

  /**
   * Registra ou atualiza a inscrição Web Push do dispositivo atual.
   * Rota: POST /api/notificacoes/subscriptions
   */
  async registerSubscription(
    token: string,
    payload: RegisterPushSubscriptionPayload
  ): Promise<ApiResponse<{ id: string }>> {
    const res = await fetch(`${API_URL}/api/notificacoes/subscriptions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      await parseErrorResponse(res);
    }

    return (await res.json()) as ApiResponse<{ id: string }>;
  },

  /**
   * Remove a inscrição Web Push do dispositivo atual no servidor.
   * Rota: DELETE /api/notificacoes/subscriptions
   */
  async deleteSubscription(
    token: string,
    payload: DeletePushSubscriptionPayload,
    signal?: AbortSignal
  ): Promise<ApiResponse<{ removed: boolean }>> {
    const res = await fetch(`${API_URL}/api/notificacoes/subscriptions`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
      signal,
    });

    if (!res.ok) {
      await parseErrorResponse(res);
    }

    return (await res.json()) as ApiResponse<{ removed: boolean }>;
  },

  /**
   * Atualiza parcialmente as preferências granulares de notificação do usuário autenticado.
   * Rota: PATCH /api/notificacoes/preferencias
   */
  async updatePreferences(
    token: string,
    payload: UpdateNotificationPreferencesPayload
  ): Promise<ApiResponse<NotificationPreferencesDTO>> {
    const res = await fetch(`${API_URL}/api/notificacoes/preferencias`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      await parseErrorResponse(res);
    }

    return (await res.json()) as ApiResponse<NotificationPreferencesDTO>;
  },

  /**
   * Dispara uma notificação push de verificação para os dispositivos do próprio usuário.
   * Rota: POST /api/notificacoes/teste
   */
  async sendTestPush(
    token: string,
    payload?: TestPushPayload
  ): Promise<ApiResponse<TestPushResultDTO>> {
    const res = await fetch(`${API_URL}/api/notificacoes/teste`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload || {}),
    });

    if (!res.ok) {
      await parseErrorResponse(res);
    }

    return (await res.json()) as ApiResponse<TestPushResultDTO>;
  },

  /**
   * Lista o histórico paginado de notificações in-app do usuário autenticado.
   * Rota: GET /api/notificacoes?page=1&limit=5
   */
  async listInbox(
    token: string,
    page = 1,
    limit = 5
  ): Promise<ApiResponse<InboxNotificationsResponseDTO>> {
    const searchParams = new URLSearchParams({
      page: String(page),
      limit: String(limit),
    });

    const res = await fetch(`${API_URL}/api/notificacoes?${searchParams.toString()}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) {
      await parseErrorResponse(res);
    }

    return (await res.json()) as ApiResponse<InboxNotificationsResponseDTO>;
  },

  /**
   * Marca uma notificação específica como lida.
   * Rota: PATCH /api/notificacoes/:id/lida
   */
  async markAsRead(token: string, id: string): Promise<ApiResponse<{ read: boolean }>> {
    const res = await fetch(`${API_URL}/api/notificacoes/${encodeURIComponent(id)}/lida`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) {
      await parseErrorResponse(res);
    }

    return (await res.json()) as ApiResponse<{ read: boolean }>;
  },

  /**
   * Marca todas as notificações não lidas do usuário como lidas.
   * Rota: PATCH /api/notificacoes/ler-todas
   */
  async markAllAsRead(token: string): Promise<ApiResponse<{ markedCount: number }>> {
    const res = await fetch(`${API_URL}/api/notificacoes/ler-todas`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) {
      await parseErrorResponse(res);
    }

    return (await res.json()) as ApiResponse<{ markedCount: number }>;
  },
};

/**
 * Tenta desinscrever com segurança o Web Push do dispositivo atual durante o logout.
 * Usa timeout curto e absorve erros de rede para nunca travar o encerramento de sessão offline.
 */
export async function unsubscribeCurrentDevicePushSafely(
  token?: string | null,
  timeoutMs = 2500
): Promise<void> {
  if (
    typeof window === 'undefined' ||
    !('serviceWorker' in navigator) ||
    !('PushManager' in window)
  ) {
    return;
  }

  try {
    const registration = await navigator.serviceWorker.getRegistration();
    const subscription = await registration?.pushManager?.getSubscription();
    if (!subscription) return;

    const endpoint = subscription.endpoint;

    if (token && (typeof navigator === 'undefined' || navigator.onLine)) {
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);
      try {
        await notificationApi.deleteSubscription(token, { endpoint }, controller.signal);
      } catch {
        // Ignora falhas de rede/timeout durante logout
      } finally {
        window.clearTimeout(timeoutId);
      }
    }

    await subscription.unsubscribe().catch(() => undefined);
  } catch {
    // Falha silenciosa para garantir que o logout nunca seja bloqueado
  }
}
