import { z } from 'zod';

/**
 * Schema de validação para query params nas rotas de download de anexos
 * (GET /api/turmas/eventos/:id/anexos/:anexoId/download e GET /api/avisos/:id/anexos/:anexoId/download).
 */
export const attachmentDownloadQuerySchema = z.object({
  disposition: z.enum(['inline', 'attachment']).default('inline'),
});

export type AttachmentDownloadQuery = z.infer<typeof attachmentDownloadQuerySchema>;
