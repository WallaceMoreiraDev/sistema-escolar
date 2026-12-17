import { SupabaseClient } from '@supabase/supabase-js';
import { Database } from '@shared/types/database.types';
import { SubgrupoTurma } from '@shared/types/user.types';
import { RawUserWithTurma } from '../dtos/userDto';
import { assertClassNotArchived } from '../utils/classStatusGuard';

export class UserRepository {
  private static readonly USER_SELECT_FIELDS = `
    id,
    nome,
    email,
    role,
    onboarding_concluido,
    termos_aceitos_em,
    subgrupo_turma,
    subgrupo_confirmado_versao,
    turmas (
      id,
      nome_oficial,
      codigo_convite,
      ano,
      curso,
      turno,
      local_sala,
      ciclo_letivo,
      status_ciclo,
      lideranca_provisoria,
      virada_em,
      subgrupo_ciclo_versao
    )
  `;

  constructor(private readonly supabase: SupabaseClient<Database>) {}

  /**
   * Busca os dados do usuário e a turma vinculada (se houver).
   * Segue o princípio Fail-Fast: apenas PGRST116 (não encontrado) retorna null.
   * Erros de banco ou permissão são propagados.
   */
  async getUserProfile(userId: string): Promise<RawUserWithTurma | null> {
    const { data, error } = await this.supabase
      .from('usuarios')
      .select(UserRepository.USER_SELECT_FIELDS)
      .eq('id', userId)
      .single();

    if (error) {
      // PGRST116 = JSON object requested, multiple (or no) rows returned -> Usuário não existe
      if (error.code === 'PGRST116') {
        return null;
      }
      throw error;
    }

    if (!data) {
      return null;
    }

    return data as RawUserWithTurma;
  }

  /**
   * Atualiza o nome oficial do usuário, marca onboarding_concluido como true e grava o consentimento dos termos LGPD.
   */
  async updateUserName(userId: string, nome: string): Promise<RawUserWithTurma> {
    const { data, error } = await this.supabase
      .from('usuarios')
      .update({ 
        nome, 
        onboarding_concluido: true,
        termos_aceitos_em: new Date().toISOString()
      })
      .eq('id', userId)
      .select(UserRepository.USER_SELECT_FIELDS)
      .single();

    if (error || !data) {
      throw error || new Error('Falha ao atualizar o usuário.');
    }

    return data as RawUserWithTurma;
  }

  /**
   * Atualiza a divisão de subgrupo da turma do aluno ('GERAL', 'TURMA_A', 'TURMA_B').
   */
  async updateSubgrupo(userId: string, subgrupo: SubgrupoTurma): Promise<RawUserWithTurma> {
    const { data, error } = await this.supabase
      .from('usuarios')
      .update({ subgrupo_turma: subgrupo })
      .eq('id', userId)
      .select(UserRepository.USER_SELECT_FIELDS)
      .single();

    if (error || !data) {
      throw error || new Error('Falha ao atualizar o subgrupo do usuário.');
    }

    return data as RawUserWithTurma;
  }

  /**
   * Garante que a turma não esteja arquivada (somente leitura) antes de mutações.
   */
  async assertTurmaNotArchived(turmaId: string): Promise<void> {
    await assertClassNotArchived(this.supabase, turmaId);
  }
}
