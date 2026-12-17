import { SupabaseClient } from '@supabase/supabase-js';
import { Database } from '@shared/types/database.types';
import {
  InboxNotificationDTO,
  RegisterPushSubscriptionPayload,
} from '@shared/types/notification.types';
import { RawNotificationPreferences } from '../dtos/notificationDto';

export interface PushSubscriptionRecord {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface DispatchSubscriptionTarget {
  subscription_id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface UpcomingEveReminderEvent {
  id: string;
  turma_id: string;
  materia: string;
  categoria: Database['public']['Enums']['evento_categoria'];
  data_hora_limite: string;
  descricao: string | null;
  grupo_destinatario: string;
}

/**
 * Repositório de Notificações Web Push, Preferências Granulares e Idempotência de Lembretes.
 * Única camada autorizada a interagir com o Supabase (GEMINI.md Seção 4).
 */
export class NotificationRepository {
  constructor(private readonly supabase: SupabaseClient<Database>) {}

  /**
   * Conta a quantidade de dispositivos Web Push ativos do usuário autenticado (RLS).
   */
  async countOwnSubscriptions(): Promise<number> {
    const { count, error } = await this.supabase
      .from('push_subscriptions')
      .select('id', { count: 'exact', head: true });

    if (error) {
      throw error;
    }

    return count ?? 0;
  }

  /**
   * Lista as assinaturas Web Push pertencentes ao usuário autenticado (RLS).
   */
  async listOwnSubscriptions(endpoint?: string): Promise<PushSubscriptionRecord[]> {
    let query = this.supabase
      .from('push_subscriptions')
      .select('id, endpoint, p256dh, auth');

    if (endpoint) {
      query = query.eq('endpoint', endpoint);
    }

    const { data, error } = await query;

    if (error) {
      throw error;
    }

    return (data || []) as PushSubscriptionRecord[];
  }

  /**
   * Registra ou atualiza atomicamente a assinatura Web Push via RPC `upsert_push_subscription`.
   */
  async upsertSubscription(payload: RegisterPushSubscriptionPayload): Promise<string> {
    const { data, error } = await this.supabase.rpc('upsert_push_subscription', {
      p_endpoint: payload.endpoint,
      p_p256dh: payload.p256dh,
      p_auth: payload.auth,
      p_plataforma: payload.plataforma,
      p_is_pwa_standalone: payload.isPwaStandalone,
      p_user_agent: payload.userAgent ?? undefined,
    });

    if (error || !data) {
      throw error || new Error('Falha ao registrar assinatura Web Push.');
    }

    return data;
  }

  /**
   * Remove uma assinatura Web Push pelo endpoint (RLS garante remoção apenas do próprio dono).
   */
  async deleteOwnSubscriptionByEndpoint(endpoint: string): Promise<boolean> {
    const { error, count } = await this.supabase
      .from('push_subscriptions')
      .delete({ count: 'exact' })
      .eq('endpoint', endpoint);

    if (error) {
      throw error;
    }

    return (count ?? 0) > 0;
  }

  /**
   * Remove em lote assinaturas Web Push expiradas (404/410) pelos seus IDs.
   */
  async deleteSubscriptionsByIds(ids: string[]): Promise<void> {
    if (!ids.length) return;
    const { error } = await this.supabase
      .from('push_subscriptions')
      .delete()
      .in('id', ids);

    if (error) {
      throw error;
    }
  }

  /**
   * Atualiza `last_used_at` em lote para assinaturas que receberam notificações com sucesso.
   */
  async touchSubscriptionsLastUsed(ids: string[]): Promise<void> {
    if (!ids.length) return;
    const { error } = await this.supabase
      .from('push_subscriptions')
      .update({ last_used_at: new Date().toISOString() })
      .in('id', ids);

    if (error) {
      throw error;
    }
  }

  /**
   * Consulta as preferências de notificação do usuário autenticado (RLS).
   */
  async getOwnPreferences(userId: string): Promise<RawNotificationPreferences | null> {
    const { data, error } = await this.supabase
      .from('notificacao_preferencias')
      .select('user_id, novas_atividades, avisos_gerais, lembretes_vespera, votacoes, oportunidades, updated_at')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) {
      throw error;
    }

    return data as RawNotificationPreferences | null;
  }

  /**
   * Cria ou atualiza as preferências granulares de notificação do usuário autenticado (RLS).
   */
  async upsertOwnPreferences(
    userId: string,
    prefs: {
      novas_atividades: boolean;
      avisos_gerais: boolean;
      lembretes_vespera: boolean;
      votacoes: boolean;
      oportunidades: boolean;
    }
  ): Promise<RawNotificationPreferences> {
    const { data, error } = await this.supabase
      .from('notificacao_preferencias')
      .upsert(
        {
          user_id: userId,
          ...prefs,
        },
        { onConflict: 'user_id' }
      )
      .select('user_id, novas_atividades, avisos_gerais, lembretes_vespera, votacoes, oportunidades, updated_at')
      .single();

    if (error || !data) {
      throw error || new Error('Falha ao salvar preferências de notificação.');
    }

    return data as RawNotificationPreferences;
  }

  // ===========================================================================
  // MÉTODOS INTERNOS DE BACKGROUND DISPATCH (Exclusivos para service_role)
  // ===========================================================================

  /**
   * Consulta subscriptions elegíveis para um evento via RPC `buscar_subscriptions_evento` (`service_role` only).
   */
  async findEventSubscriptions(params: {
    turmaId: string;
    grupoDestinatario: string;
    tipo: 'NOVA_ATIVIDADE' | 'LEMBRETE_VESPERA';
    eventoId?: string | null;
    autorId?: string | null;
  }): Promise<DispatchSubscriptionTarget[]> {
    const { data, error } = await this.supabase.rpc('buscar_subscriptions_evento', {
      p_turma_id: params.turmaId,
      p_grupo_destinatario: params.grupoDestinatario,
      p_tipo: params.tipo,
      p_evento_id: params.eventoId ?? undefined,
      p_autor_id: params.autorId ?? undefined,
    });

    if (error) {
      throw error;
    }

    return (data || []) as DispatchSubscriptionTarget[];
  }

  /**
   * Consulta todas as subscriptions ativas da turma para avisos de ciclo ('SISTEMA'),
   * ignorando preferências de novas atividades e respeitando apenas vínculo + onboarding (`service_role` only).
   */
  async findClassCycleSubscriptions(
    turmaId: string,
    autorId?: string | null
  ): Promise<DispatchSubscriptionTarget[]> {
    let query = this.supabase
      .from('push_subscriptions')
      .select('id, user_id, endpoint, p256dh, auth, usuarios!inner(turma_id, onboarding_concluido)')
      .eq('usuarios.turma_id', turmaId)
      .eq('usuarios.onboarding_concluido', true);

    if (autorId) {
      query = query.neq('user_id', autorId);
    }

    const { data, error } = await query;
    if (error) {
      throw error;
    }

    return (data || []).map((row) => ({
      subscription_id: row.id,
      user_id: row.user_id,
      endpoint: row.endpoint,
      p256dh: row.p256dh,
      auth: row.auth,
    }));
  }

  /**
   * Consulta subscriptions elegíveis para avisos gerais via RPC `buscar_subscriptions_aviso_geral` (`service_role` only).
   */
  async findGeneralNoticeSubscriptions(
    autorId?: string | null
  ): Promise<DispatchSubscriptionTarget[]> {
    const { data, error } = await this.supabase.rpc('buscar_subscriptions_aviso_geral', {
      p_autor_id: autorId ?? undefined,
    });

    if (error) {
      throw error;
    }

    return (data || []) as DispatchSubscriptionTarget[];
  }

  /**
   * Busca eventos cuja `data_hora_limite` está dentro da janela de lembrete de véspera (`service_role` only).
   */
  async findUpcomingEventsForEveReminder(
    minIso: string,
    maxIso: string
  ): Promise<UpcomingEveReminderEvent[]> {
    const { data, error } = await this.supabase
      .from('eventos')
      .select('id, turma_id, materia, categoria, data_hora_limite, descricao, grupo_destinatario')
      .is('arquivado_em', null)
      .gte('data_hora_limite', minIso)
      .lte('data_hora_limite', maxIso)
      .order('data_hora_limite', { ascending: true });

    if (error) {
      throw error;
    }

    return (data || []) as UpcomingEveReminderEvent[];
  }

  /**
   * Reserva atomicamente o envio do lembrete de véspera em `notificacao_lembretes_enviados` (`service_role` only).
   * Retorna `{ reserved: false }` caso ocorra conflito de unicidade (`23505`), garantindo idempotência.
   */
  async reserveEveReminder(
    eventoId: string
  ): Promise<{ reserved: boolean; reminderId?: string }> {
    const { data, error } = await this.supabase
      .from('notificacao_lembretes_enviados')
      .insert({
        evento_id: eventoId,
        tipo_lembrete: 'VESPERA_24H',
        total_destinatarios: 0,
      })
      .select('id')
      .single();

    if (error) {
      if (error.code === '23505') {
        return { reserved: false };
      }
      throw error;
    }

    return {
      reserved: true,
      reminderId: data?.id,
    };
  }

  /**
   * Atualiza o total efetivo de destinatários notificados no registro de lembrete enviado.
   */
  async updateEveReminderCount(reminderId: string, totalDestinatarios: number): Promise<void> {
    const { error } = await this.supabase
      .from('notificacao_lembretes_enviados')
      .update({ total_destinatarios: Math.max(0, totalDestinatarios) })
      .eq('id', reminderId);

    if (error) {
      throw error;
    }
  }

  // ===========================================================================
  // MÉTODOS DO INBOX / HISTÓRICO IN-APP (Escopo do usuário via RLS)
  // ===========================================================================

  /**
   * Lista o histórico de notificações in-app do usuário paginado e ordenado por `created_at DESC`,
   * retornando também o total de notificações e a contagem de não lidas.
   */
  async listInboxNotifications(
    userId: string,
    page: number,
    limit: number
  ): Promise<{
    items: InboxNotificationDTO[];
    total: number;
    unreadCount: number;
  }> {
    const from = (page - 1) * limit;
    const to = from + limit - 1;

    const [listResult, unreadResult] = await Promise.all([
      this.supabase
        .from('notificacoes_usuario')
        .select('id, tipo, titulo, mensagem, url_destino, lida_em, created_at', {
          count: 'exact',
        })
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .range(from, to),
      this.supabase
        .from('notificacoes_usuario')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId)
        .is('lida_em', null),
    ]);

    if (listResult.error) {
      throw listResult.error;
    }
    if (unreadResult.error) {
      throw unreadResult.error;
    }

    const items: InboxNotificationDTO[] = (listResult.data || []).map((row) => ({
      id: row.id,
      tipo: row.tipo as InboxNotificationDTO['tipo'],
      titulo: row.titulo,
      mensagem: row.mensagem,
      urlDestino: row.url_destino,
      lidaEm: row.lida_em,
      createdAt: row.created_at,
    }));

    return {
      items,
      total: listResult.count ?? 0,
      unreadCount: unreadResult.count ?? 0,
    };
  }

  /**
   * Marca uma notificação específica do usuário como lida de forma idempotente.
   */
  async markInboxNotificationAsRead(userId: string, notificationId: string): Promise<boolean> {
    const { data, error } = await this.supabase
      .from('notificacoes_usuario')
      .update({ lida_em: new Date().toISOString() })
      .eq('id', notificationId)
      .eq('user_id', userId)
      .select('id')
      .maybeSingle();

    if (error) {
      throw error;
    }

    return Boolean(data);
  }

  /**
   * Marca todas as notificações não lidas do usuário como lidas.
   */
  async markAllInboxNotificationsAsRead(userId: string): Promise<number> {
    const { data, error } = await this.supabase
      .from('notificacoes_usuario')
      .update({ lida_em: new Date().toISOString() })
      .eq('user_id', userId)
      .is('lida_em', null)
      .select('id');

    if (error) {
      throw error;
    }

    return data?.length ?? 0;
  }

  /**
   * Gera notificações in-app em lote para um evento da turma (`service_role` only).
   */
  async createEventInboxNotifications(params: {
    turmaId: string;
    grupoDestinatario: string;
    tipo: 'NOVA_ATIVIDADE' | 'LEMBRETE_VESPERA';
    titulo: string;
    mensagem: string;
    urlDestino: string;
    autorId?: string | null;
    eventoId?: string | null;
  }): Promise<number> {
    const { data, error } = await this.supabase.rpc('criar_notificacoes_inbox_evento', {
      p_turma_id: params.turmaId,
      p_grupo_destinatario: params.grupoDestinatario,
      p_tipo: params.tipo,
      p_titulo: params.titulo,
      p_mensagem: params.mensagem,
      p_url_destino: params.urlDestino,
      p_autor_id: params.autorId ?? undefined,
      p_evento_id: params.eventoId ?? undefined,
    });

    if (error) {
      throw error;
    }

    return typeof data === 'number' ? data : 0;
  }

  /**
   * Gera notificações in-app em lote para um aviso do Mural Geral (`service_role` only).
   */
  async createGeneralNoticeInboxNotifications(params: {
    titulo: string;
    mensagem: string;
    urlDestino: string;
    autorId?: string | null;
  }): Promise<number> {
    const { data, error } = await this.supabase.rpc('criar_notificacoes_inbox_mural', {
      p_titulo: params.titulo,
      p_mensagem: params.mensagem,
      p_url_destino: params.urlDestino,
      p_autor_id: params.autorId ?? undefined,
    });

    if (error) {
      throw error;
    }

    return typeof data === 'number' ? data : 0;
  }
}
