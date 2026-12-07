import { SupabaseClient } from '@supabase/supabase-js';
import { Database } from '@shared/types/database.types';
import { AdminStatsDTO } from '@shared/types/adminStats.types';

/**
 * Repositório de Estatísticas do Admin Geral (GEMINI.md Seção 4).
 * Invoca a RPC `obter_estatisticas_admin` utilizando o cliente Supabase do usuário autenticado (RLS).
 */
export class AdminStatsRepository {
  constructor(private readonly supabase: SupabaseClient<Database>) {}

  /**
   * Obtém métricas agregadas globais ou filtradas por turma via RPC `obter_estatisticas_admin`.
   */
  async getStats(turmaId?: string): Promise<AdminStatsDTO> {
    const { data, error } = await this.supabase.rpc('obter_estatisticas_admin', {
      p_turma_id: turmaId ?? undefined,
    });

    if (error) {
      throw error;
    }

    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('Formato inválido retornado por obter_estatisticas_admin.');
    }

    return data as unknown as AdminStatsDTO;
  }
}
