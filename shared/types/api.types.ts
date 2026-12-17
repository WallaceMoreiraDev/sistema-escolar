/**
 * Contratos padronizados de resposta HTTP (GEMINI.md Seção 3).
 * Envelope de Sucesso: { success: true, data: T, meta?: { pagination?: ... } }
 * Envelope de Erro: { success: false, code: string, message?: string, details?: [...] }
 */

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiResponse<T> {
  success: true;
  data: T;
  meta?: {
    pagination?: PaginationMeta;
    totalPendentes?: number;
  };
}

export interface ApiErrorDetail {
  path: string;
  message: string;
}

/**
 * Contrato de retorno para endpoints de download de anexos privados
 * (GET /api/turmas/eventos/:id/anexos/:anexoId/download e GET /api/avisos/:id/anexos/:anexoId/download).
 */
export interface AttachmentDownloadResponseDTO {
  downloadUrl: string;
  forceDownloadUrl: string;
  nomeArquivo: string;
  mimeType: string;
}

/**
 * Códigos de erro padronizados da API (GEMINI.md Seção 3).
 */
export type ApiErrorCode =
  | 'AUTH_UNAUTHORIZED'
  | 'AUTH_FORBIDDEN'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'VALIDATION_ERROR'
  | 'INTERNAL_SERVER_ERROR'
  | 'BAD_REQUEST'
  | 'CONTENT_POLICY_VIOLATION'
  | 'ATTACHMENT_LIMIT_EXCEEDED'
  | 'ATTACHMENT_NOT_FOUND'
  | string;

export interface ApiErrorResponse {
  success: false;
  code: ApiErrorCode;
  message?: string;
  details?: ApiErrorDetail[];
}
