import { Database } from './database.types';
import { AnoTurma, StatusCicloTurma, TurnoTurma } from './class.types';

export type UserRole = NonNullable<Database['public']['Enums']['user_role']>;

export type SubgrupoTurma = 'GERAL' | 'TURMA_A' | 'TURMA_B';

/**
 * Resumo dos dados da Turma mapeados para o DTO em camelCase (GEMINI.md Seção 2).
 */
export interface TurmaSummaryDTO {
  id: string;
  nomeOficial: string;
  codigoConvite?: string | null;
  ano?: AnoTurma | null;
  curso?: string | null;
  turno?: TurnoTurma | null;
  localSala?: string | null;
  cicloLetivo?: string;
  statusCiclo?: StatusCicloTurma;
  liderancaProvisoria?: boolean;
  viradaEm?: string | null;
  subgrupoCicloVersao?: number;
}

/**
 * Perfil do usuário autenticado retornado por GET /api/me e PUT /api/me/profile.
 * SSOT (Única Fonte da Verdade) consumida tanto pelo Backend quanto pelo Frontend.
 */
export interface UserProfileDTO {
  id: string;
  nome: string;
  email: string;
  role: UserRole;
  onboardingConcluido: boolean;
  termosAceitosEm?: string | null;
  subgrupoTurma: SubgrupoTurma;
  subgrupoConfirmadoVersao?: number;
  turma: TurmaSummaryDTO | null;
}

/**
 * Payload esperado para atualização de perfil (Onboarding).
 */
export interface UpdateProfilePayload {
  nome: string;
}

/**
 * Payload esperado para atualização de subgrupo da turma.
 */
export interface UpdateSubgrupoPayload {
  subgrupo: SubgrupoTurma;
}
