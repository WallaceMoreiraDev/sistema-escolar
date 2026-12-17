import { Database } from './database.types';
import { UserRole } from './user.types';

export type AnoTurma = Database['public']['Enums']['ano_type'];
export type TurnoTurma = Database['public']['Enums']['turno_type'];
export type PedidoStatus = Database['public']['Enums']['pedido_status'];
export type StatusCicloTurma = 'ativa' | 'aguardando_virada' | 'arquivada';
export type ModoLiderancaCiclo = 'continuar' | 'provisoria' | 'transferir';
export type ClassCycleAuditAction =
  | 'VIRADA_CICLO'
  | 'STATUS_ALTERADO'
  | 'LIDERANCA_TRANSFERIDA'
  | 'EVENTOS_RESTAURADOS';
export type ClassCycleReportStatus = 'pendente' | 'resolvido';

/**
 * DTO Oficial de Solicitação de Criação de Turma mapeado para camelCase (GEMINI.md Seções 2 e 4).
 * SSOT compartilhado entre Backend e Frontend.
 */
export interface ClassRequestDTO {
  id: string;
  usuarioId: string;
  ano: AnoTurma;
  turno: TurnoTurma;
  curso: string;
  localSala: string | null;
  justificativa: string | null;
  status: PedidoStatus;
  createdAt: string; // ISO 8601 UTC
}

/**
 * Payload para envio de solicitação de turma pelo aluno (POST /api/turmas/pedidos).
 */
export interface CreateClassRequestPayload {
  ano: AnoTurma;
  turno: TurnoTurma;
  curso: string;
  localSala?: string | null;
  justificativa?: string | null;
}

/**
  * DTO Oficial para a visualização do Administrador Geral na fila de moderação.
  * Inclui os dados do aluno solicitante (join com usuarios).
  */
export interface AdminClassRequestDTO extends ClassRequestDTO {
  solicitante: {
    id: string;
    nome: string;
    email: string;
  };
}

/**
  * Payload para aprovação de pedido de turma (POST /api/admin/pedidos-turma/:id/aprovar).
  */
export interface ApproveClassRequestPayload {
  nomeOficial?: string;
  codigoConvite?: string;
}

/**
  * Resposta de sucesso na aprovação de turma.
  */
export interface ApproveClassRequestResponse {
  turmaId: string;
  nomeOficial: string;
  codigoConvite: string;
}

/**
 * Payload para ingresso em turma por código de convite (POST /api/turmas/entrar).
 */
export interface JoinClassPayload {
  codigoConvite: string;
}

/**
 * Resposta de sucesso ao ingressar em uma turma por código.
 */
export interface JoinClassResponse {
  turmaId: string;
  nomeOficial: string;
}

/**
 * DTO para membro da turma (colega de sala / liderança).
 */
export interface ClassMemberDTO {
  id: string;
  nome: string;
  email: string;
  role: UserRole;
  dataEntradaTurma: string | null;
}

/**
 * Resposta de sucesso em operações de moderação de membros da turma (promover, rebaixar, expulsar).
 */
export interface ClassMemberActionResponse {
  message: string;
}

/**
 * DTO para turma ativa gerenciada pelo Administrador Geral (Admin).
 */
export interface ActiveClassDTO {
  id: string;
  nomeOficial: string;
  codigoConvite: string;
  ano: AnoTurma;
  curso: string;
  turno: TurnoTurma;
  localSala: string | null;
  dataCriacao: string; // ISO 8601 UTC
  activeMembers: number;
  cicloLetivo?: string;
  statusCiclo?: StatusCicloTurma;
  liderancaProvisoria?: boolean;
  viradaEm?: string | null;
  subgrupoCicloVersao?: number;
  // Campos opcionais de conveniência/compatibilidade
  name?: string;
  shift?: TurnoTurma;
  createdAt?: string;
}

/**
 * Prévia de arquivamento de eventos por data de corte + lotes disponíveis para restauração.
 */
export interface ArchivedBatchDTO {
  arquivadoEm: string; // ISO 8601 UTC
  quantidade: number;
}

export interface ArchivePreviewDTO {
  eventosParaArquivar: number;
  eventosMantidos: number;
  lotesArquivados: ArchivedBatchDTO[];
}

export interface ExecuteClassCyclePayload {
  turmaId?: string;
  nomeOficial: string;
  ano?: AnoTurma | null;
  curso?: string | null;
  cicloLetivo: string;
  turno: TurnoTurma;
  localSala?: string | null;
  dataCorteArquivamento?: string | null;
  removerLinkIds?: string[];
  pedirReconfirmacaoSubgrupo?: boolean;
  gerarNovoCodigo?: boolean;
  modoLideranca: ModoLiderancaCiclo;
  novoLiderId?: string | null;
  liderAnteriorId?: string | null;
}

export interface ExecuteClassCycleResponse {
  turmaId: string;
  nomeOficial: string;
  cicloLetivo: string;
  codigoConvite: string;
  eventosArquivados: number;
  arquivadoEm: string | null;
  linksRemovidos: number;
  notificacoesEnviadas: number;
}

export interface UpdateClassCycleStatusPayload {
  turmaId?: string;
  statusCiclo: StatusCicloTurma;
}

export interface RestoreArchivedEventsPayload {
  turmaId?: string;
  arquivadoEm?: string | null;
  eventoIds?: string[];
}

export interface RestoreArchivedEventsResponse {
  turmaId: string;
  eventosRestaurados: number;
}

export interface ClassCycleAuditDTO {
  id: string;
  turmaId: string;
  atorId: string | null;
  atorNome: string | null;
  acao: ClassCycleAuditAction;
  resumo: Record<string, unknown>;
  createdAt: string;
}

export interface ClassCycleReportDTO {
  id: string;
  turmaId: string;
  turmaNome?: string | null;
  autorId: string;
  autorNome?: string | null;
  motivo: string;
  detalhes: string | null;
  status: ClassCycleReportStatus;
  respostaAdmin: string | null;
  resolvidoPor: string | null;
  resolvidoEm: string | null;
  createdAt: string;
}

export interface MyClassCycleReportsDTO {
  pendente: ClassCycleReportDTO | null;
  ultimoResolvido: ClassCycleReportDTO | null;
}

export interface CreateClassCycleReportPayload {
  motivo: string;
  detalhes?: string | null;
}

export interface ResolveClassCycleReportPayload {
  respostaAdmin?: string | null;
}

export interface AdminUpdateClassCyclePayload {
  statusCiclo?: StatusCicloTurma;
  novoLiderId?: string | null;
  liderAnteriorId?: string | null;
}

