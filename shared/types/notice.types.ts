import { Database } from './database.types';

export type AvisoRemetente = Database['public']['Enums']['aviso_remetente'];
export type AvisoBadge = Database['public']['Enums']['aviso_badge'];

/**
 * Anexo físico armazenado no Supabase Storage (bucket mural-anexos) e associado a um aviso geral.
 */
export interface NoticeAttachmentDTO {
  id: string;
  avisoId: string;
  nomeArquivo: string;
  storagePath: string;
  tamanhoBytes: number;
  mimeType: string;
  downloadUrl?: string;
  createdAt: string; // ISO 8601 UTC
}

/**
 * DTO Oficial de Aviso Geral mapeado para camelCase (GEMINI.md Seções 2 e 4).
 * SSOT compartilhado entre Backend e Frontend.
 */
export interface NoticeDTO {
  id: string;
  titulo: string;
  mensagem: string;
  remetente: AvisoRemetente;
  badgeDestaque: AvisoBadge;
  dataPostagem: string; // ISO 8601 UTC
  gremioId?: string | null;
  links: Array<{ titulo: string; url: string }>;
  imagemUrl?: string | null;
  anexos: NoticeAttachmentDTO[];
}

/**
 * Payload para criação de aviso geral.
 */
export interface CreateNoticePayload {
  titulo: string;
  mensagem: string;
  remetente: AvisoRemetente;
  badgeDestaque: AvisoBadge;
  gremioId?: string | null;
  links?: Array<{ titulo: string; url: string }>;
}

/**
 * Payload para edição de aviso geral.
 */
export type UpdateNoticePayload = CreateNoticePayload;
