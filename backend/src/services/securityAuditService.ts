import { SupabaseClient } from '@supabase/supabase-js';
import { Database } from '@shared/types/database.types';
import { SecurityIncidentType } from '@shared/types';

/**
 * Registra incidentes de segurança (bloqueios de moderação e tentativas de abuso de cota)
 * de forma fail-safe para nunca interromper o fluxo de erro principal.
 */
export class SecurityAuditService {
  static async recordSafely(
    supabase: SupabaseClient<Database>,
    params: {
      tipo: SecurityIncidentType;
      userId: string;
      turmaId?: string | null;
      recurso: string;
      motivo: string;
    }
  ): Promise<void> {
    try {
      await supabase.rpc('registrar_incidente_seguranca', {
        p_tipo: params.tipo,
        p_user_id: params.userId,
        p_turma_id: params.turmaId ?? undefined,
        p_recurso: params.recurso,
        p_motivo: params.motivo,
      });
    } catch {
      // Falha silenciosa intencional para não mascarar a exceção de negócio original
    }
  }
}
