import { SupabaseClient } from '@supabase/supabase-js';
import { Database } from '@shared/types/database.types';
import { AppError } from './AppError';

/**
 * Garante que uma turma não esteja no estado somente leitura (`arquivada`)
 * antes de executar mutações de escrita em eventos, anexos, links ou subgrupo.
 */
export async function assertClassNotArchived(
  supabase: SupabaseClient<Database>,
  turmaId: string
): Promise<void> {
  const { data, error } = await supabase
    .from('turmas')
    .select('status_ciclo')
    .eq('id', turmaId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  if (!data) {
    throw new AppError('CLASS_NOT_FOUND', 404, 'Turma não encontrada.');
  }

  if (data.status_ciclo === 'arquivada') {
    throw new AppError(
      'CLASS_ARCHIVED',
      403,
      'Esta turma foi encerrada/arquivada e está em modo somente leitura.'
    );
  }
}
