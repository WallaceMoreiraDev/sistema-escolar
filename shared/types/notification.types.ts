/**
 * Contratos compartilhados (SSOT) para Notificações Web Push e Preferências Granulares.
 * Consumidos pelo Backend (Cloudflare Workers) e Frontend (React + Service Worker).
 */

export type PushPlatform = 'android' | 'ios' | 'desktop' | 'web';

export type WebPushNotificationType =
  | 'NOVA_ATIVIDADE'
  | 'AVISO_GERAL'
  | 'LEMBRETE_VESPERA'
  | 'SISTEMA'
  | 'TESTE';

/**
 * Payload esperado para registro/atualização de dispositivo Web Push (POST /api/notificacoes/subscriptions).
 */
export interface RegisterPushSubscriptionPayload {
  endpoint: string;
  p256dh: string;
  auth: string;
  plataforma: PushPlatform;
  isPwaStandalone: boolean;
  userAgent?: string | null;
}

/**
 * Payload esperado para remoção de dispositivo Web Push (DELETE /api/notificacoes/subscriptions).
 */
export interface DeletePushSubscriptionPayload {
  endpoint: string;
}

/**
 * Preferências granulares de notificação do usuário autenticado.
 */
export interface NotificationPreferencesDTO {
  novasAtividades: boolean;
  avisosGerais: boolean;
  lembretesVespera: boolean;
  votacoes: boolean;
  oportunidades: boolean;
  updatedAt?: string | null;
}

/**
 * Payload parcial para atualização de preferências (PATCH /api/notificacoes/preferencias).
 */
export interface UpdateNotificationPreferencesPayload {
  novasAtividades?: boolean;
  avisosGerais?: boolean;
  lembretesVespera?: boolean;
  votacoes?: boolean;
  oportunidades?: boolean;
}

/**
 * Status consolidado da configuração Web Push para o usuário autenticado (GET /api/notificacoes/config).
 */
export interface PushConfigStatusDTO {
  configured: boolean;
  vapidPublicKey: string | null;
  activeDevicesCount: number;
  preferencias: NotificationPreferencesDTO;
}

/**
 * Payload opcional para disparo de notificação de teste (POST /api/notificacoes/teste).
 */
export interface TestPushPayload {
  endpoint?: string;
}

/**
 * Resultado do disparo de notificação de teste (POST /api/notificacoes/teste).
 */
export interface TestPushResultDTO {
  sentCount: number;
  expiredRemovedCount: number;
}

/**
 * Contrato oficial do JSON criptografado (RFC 8291) entregue ao Service Worker no evento `push`.
 */
export interface WebPushPayloadDTO {
  title: string;
  body: string;
  url: string; // Rota interna segura começando com '/app/'
  tag: string;
  type: WebPushNotificationType;
}

export type InboxNotificationType =
  | 'NOVA_ATIVIDADE'
  | 'AVISO_GERAL'
  | 'LEMBRETE_VESPERA'
  | 'SISTEMA';

/**
 * Item do Inbox / Histórico de Notificações In-App (retenção de 30 dias).
 */
export interface InboxNotificationDTO {
  id: string;
  tipo: InboxNotificationType;
  titulo: string;
  mensagem: string;
  urlDestino: string;
  lidaEm: string | null;
  createdAt: string;
}

/**
 * Resposta da listagem paginada do Inbox de Notificações (GET /api/notificacoes).
 */
export interface InboxNotificationsResponseDTO {
  items: InboxNotificationDTO[];
  unreadCount: number;
}
