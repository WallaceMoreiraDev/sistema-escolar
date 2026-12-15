import { z } from 'zod';

export const securityIncidentTypeEnum = z.enum(
  ['MODERATION_BLOCKED', 'STORAGE_ABUSE_BLOCKED', 'EVENT_SPAM_BLOCKED'],
  {
    errorMap: () => ({
      message:
        'Tipo de incidente inválido. Opções válidas: MODERATION_BLOCKED, STORAGE_ABUSE_BLOCKED ou EVENT_SPAM_BLOCKED.',
    }),
  }
);

export type SecurityIncidentTypeSchema = z.infer<typeof securityIncidentTypeEnum>;

/**
 * Query params para listagem paginada de incidentes de segurança (GET /api/admin/sistema/incidentes).
 */
export const listSecurityIncidentsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(20).default(5),
  tipo: securityIncidentTypeEnum.optional(),
});

export type ListSecurityIncidentsQuery = z.infer<typeof listSecurityIncidentsQuerySchema>;
