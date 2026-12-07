import { SupabaseClient } from '@supabase/supabase-js';
import { Database } from '@shared/types/database.types';
import { RawPlatformAnnouncementWithTurma } from '../dtos/platformAnnouncementDto';

export type InsertPlatformAnnouncementData =
  Database['public']['Tables']['comunicados_plataforma']['Insert'];
export type UpdatePlatformAnnouncementData =
  Database['public']['Tables']['comunicados_plataforma']['Update'];

export interface PaginatedAnnouncementsResult {
  announcements: RawPlatformAnnouncementWithTurma[];
  total: number;
}

/**
 * Repositório de Comunicados Dinâmicos da Plataforma e Dispensas por Usuário (GEMINI.md Seção 4).
 * Todas as operações utilizam o cliente Supabase do usuário autenticado (RLS estrito).
 */
export class PlatformAnnouncementRepository {
  private static readonly SELECT_FIELDS = `
    id,
    tipo,
    estilo,
    titulo,
    mensagem,
    cta_label,
    cta_url,
    publico_alvo,
    turma_id,
    dispensavel,
    ativo,
    expira_em,
    criado_por,
    created_at,
    updated_at,
    turmas (
      nome_oficial
    )
  `;

  constructor(private readonly supabase: SupabaseClient<Database>) {}

  /**
   * Lista todos os comunicados com paginação real no banco (`LIMIT`/`OFFSET`) para o Admin Geral.
   */
  async listPaginated(page: number, limit: number): Promise<PaginatedAnnouncementsResult> {
    const from = (page - 1) * limit;
    const to = from + limit - 1;

    const { data, count, error } = await this.supabase
      .from('comunicados_plataforma')
      .select(PlatformAnnouncementRepository.SELECT_FIELDS, { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(from, to);

    if (error) {
      throw error;
    }

    return {
      announcements: (data || []) as unknown as RawPlatformAnnouncementWithTurma[],
      total: count ?? 0,
    };
  }

  /**
   * Busca um comunicado específico por ID (respeitando RLS).
   */
  async findById(id: string): Promise<RawPlatformAnnouncementWithTurma | null> {
    const { data, error } = await this.supabase
      .from('comunicados_plataforma')
      .select(PlatformAnnouncementRepository.SELECT_FIELDS)
      .eq('id', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null;
      }
      throw error;
    }

    return data as unknown as RawPlatformAnnouncementWithTurma;
  }

  /**
   * Verifica se uma turma existe na base antes de vincular um comunicado segmentado.
   */
  async turmaExists(turmaId: string): Promise<boolean> {
    const { data, error } = await this.supabase
      .from('turmas')
      .select('id')
      .eq('id', turmaId)
      .maybeSingle();

    if (error) {
      throw error;
    }

    return Boolean(data?.id);
  }

  /**
   * Insere um novo comunicado da plataforma (RLS exige `is_admin()`).
   */
  async create(
    payload: InsertPlatformAnnouncementData
  ): Promise<RawPlatformAnnouncementWithTurma> {
    const { data, error } = await this.supabase
      .from('comunicados_plataforma')
      .insert(payload)
      .select(PlatformAnnouncementRepository.SELECT_FIELDS)
      .single();

    if (error || !data) {
      throw error || new Error('Falha ao criar comunicado da plataforma.');
    }

    return data as unknown as RawPlatformAnnouncementWithTurma;
  }

  /**
   * Atualiza um comunicado existente (RLS exige `is_admin()`).
   */
  async update(
    id: string,
    payload: UpdatePlatformAnnouncementData
  ): Promise<RawPlatformAnnouncementWithTurma | null> {
    const { data, error } = await this.supabase
      .from('comunicados_plataforma')
      .update(payload)
      .eq('id', id)
      .select(PlatformAnnouncementRepository.SELECT_FIELDS)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null;
      }
      throw error;
    }

    return data as unknown as RawPlatformAnnouncementWithTurma;
  }

  /**
   * Exclui um comunicado da plataforma por ID (RLS exige `is_admin()`).
   */
  async delete(id: string): Promise<boolean> {
    const { error, count } = await this.supabase
      .from('comunicados_plataforma')
      .delete({ count: 'exact' })
      .eq('id', id);

    if (error) {
      throw error;
    }

    return (count ?? 0) > 0;
  }

  /**
   * Lista comunicados ativos, não expirados e elegíveis para o usuário autenticado.
   * O filtro de elegibilidade por `publico_alvo` e expiração é aplicado diretamente via RLS.
   */
  async listActiveEligible(): Promise<RawPlatformAnnouncementWithTurma[]> {
    const nowIso = new Date().toISOString();

    const { data, error } = await this.supabase
      .from('comunicados_plataforma')
      .select(PlatformAnnouncementRepository.SELECT_FIELDS)
      .eq('ativo', true)
      .or(`expira_em.is.null,expira_em.gt.${nowIso}`)
      .order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    return (data || []) as unknown as RawPlatformAnnouncementWithTurma[];
  }

  /**
   * Consulta o papel e o vínculo de turma do usuário autenticado (via RLS)
   * para aplicar filtragem estrita de elegibilidade de `publico_alvo`.
   */
  async findUserAudienceProfile(
    userId: string
  ): Promise<{ role: string; turmaId: string | null } | null> {
    const { data, error } = await this.supabase
      .from('usuarios')
      .select('role, turma_id')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      throw error;
    }

    if (!data) {
      return null;
    }

    return {
      role: data.role ?? 'ALUNO',
      turmaId: data.turma_id ?? null,
    };
  }

  /**
   * Lista os IDs de comunicados já dispensados pelo usuário autenticado.
   */
  async listDismissedIdsByUser(userId: string): Promise<string[]> {
    const { data, error } = await this.supabase
      .from('comunicados_plataforma_dispensas')
      .select('comunicado_id')
      .eq('user_id', userId);

    if (error) {
      throw error;
    }

    return (data || []).map((row) => row.comunicado_id);
  }

  /**
   * Registra de forma idempotente a dispensa de um comunicado pelo usuário autenticado.
   */
  async dismissForUser(comunicadoId: string, userId: string): Promise<void> {
    const { error } = await this.supabase
      .from('comunicados_plataforma_dispensas')
      .upsert(
        {
          comunicado_id: comunicadoId,
          user_id: userId,
        },
        { onConflict: 'comunicado_id,user_id' }
      );

    if (error) {
      throw error;
    }
  }
}
