import { AnoTurma, TurnoTurma } from '@shared/types';

export const ANOS_DISPONIVEIS: readonly AnoTurma[] = ['1º', '2º', '3º'] as const;

export const CURSOS_DISPONIVEIS = [
  'Administração',
  'Automação Industrial',
  'Desenvolvimento de Sistemas',
  'Eletroeletrônica',
  'Logística',
  'Marketing',
] as const;

export const TURNOS_DISPONIVEIS: readonly TurnoTurma[] = [
  'Manhã',
  'Tarde',
  'Noite',
  'Integral',
] as const;

/**
 * Monta o nome oficial padronizado da turma no mesmo formato usado na aprovação pelo Admin.
 */
export function buildOfficialClassName(ano: AnoTurma, curso: string, turno: TurnoTurma): string {
  const cursoLimpo = curso.trim();
  if (!cursoLimpo) return '';
  return `${ano} ${cursoLimpo} - ${turno}`;
}
