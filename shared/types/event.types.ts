import { Database } from './database.types';

export type EventoCategoria = Database['public']['Enums']['evento_categoria'];

export type GrupoDestinatario = 'TODOS' | 'TURMA_A' | 'TURMA_B';

/**
 * Link de apoio associado a um evento ou atividade da turma.
 */
export interface EventLinkDTO {
  titulo: string;
  url: string;
}

/**
 * Anexo físico armazenado no Supabase Storage e associado a um evento.
 */
export interface EventAttachmentDTO {
  id: string;
  eventoId: string;
  turmaId: string;
  nomeArquivo: string;
  storagePath: string;
  tamanhoBytes: number;
  mimeType: string;
  downloadUrl?: string;
  createdAt: string; // ISO 8601 UTC
}

/**
 * DTO canônico de Evento da Turma mapeado para camelCase (GEMINI.md Seções 2 e 4).
 * SSOT compartilhado entre Backend e Frontend.
 */
export interface EventDTO {
  id: string;
  turmaId: string;
  materia: string;
  categoria: EventoCategoria;
  dataHoraLimite: string; // ISO 8601 UTC
  dataReferencia?: string | null; // ISO 8601 UTC (opcional na interface para retrocompatibilidade; API sempre retorna string | null)
  descricao: string | null;
  anexoUrl: string | null;
  links: EventLinkDTO[];
  anexos: EventAttachmentDTO[];
  criadoPor: string | null;
  createdAt: string | null; // ISO 8601 UTC
  grupoDestinatario?: GrupoDestinatario;
  arquivadoEm?: string | null;
  concluida?: boolean;
}

/**
 * Payload esperado para criação de novo evento de turma (POST /api/turmas/eventos).
 */
export interface CreateEventPayload {
  materia: string;
  categoria: EventoCategoria;
  dataHoraLimite: string;
  dataReferencia?: string | null;
  descricao?: string | null;
  anexoUrl?: string | null;
  links?: EventLinkDTO[];
  grupoDestinatario?: GrupoDestinatario;
}

/**
 * Payload esperado para atualização parcial de evento existente (PUT /api/turmas/eventos/:id).
 */
export interface UpdateEventPayload {
  materia?: string;
  categoria?: EventoCategoria;
  dataHoraLimite?: string;
  dataReferencia?: string | null;
  descricao?: string | null;
  anexoUrl?: string | null;
  links?: EventLinkDTO[];
  grupoDestinatario?: GrupoDestinatario;
}

/**
 * Rascunho estruturado retornado pelo Cadastro Relâmpago (POST /api/turmas/eventos/extrair-texto).
 * Sempre revisado pelo usuário antes de criar o evento definitivo.
 */
export interface ExtractedEventDraftDTO {
  materia: string | null;
  categoria: EventoCategoria | null;
  dataHoraLimite: string | null;
  dataReferencia: string | null;
  descricao: string | null;
  grupoDestinatario: GrupoDestinatario;
  links: EventLinkDTO[];
}
