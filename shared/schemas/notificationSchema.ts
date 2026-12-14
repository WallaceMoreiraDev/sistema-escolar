import { z } from 'zod';

/**
 * Schemas Zod compartilhados (SSOT) para validação de endpoints de Notificações Web Push.
 */

export const pushPlatformEnum = z.enum(['android', 'ios', 'desktop', 'web'], {
  errorMap: () => ({
    message: 'Plataforma inválida. Opções válidas: android, ios, desktop ou web.',
  }),
});

export type PushPlatformSchema = z.infer<typeof pushPlatformEnum>;

const BASE64URL_REGEX = /^[A-Za-z0-9_-]+={0,2}$/;

/**
 * Validação estrita de endpoint Web Push:
 * - Exige protocolo HTTPS válido
 * - Proíbe espaços em branco
 * - Limita tamanho a 2048 caracteres
 * - Proíbe credenciais embutidas na URL (username/password)
 */
export const pushEndpointSchema = z
  .string({ required_error: 'O endpoint da assinatura push é obrigatório.' })
  .trim()
  .min(10, 'Endpoint de push inválido.')
  .max(2048, 'O endpoint de push deve ter no máximo 2048 caracteres.')
  .refine((value) => !/\s/.test(value), {
    message: 'O endpoint de push não pode conter espaços.',
  })
  .refine(
    (value) => {
      try {
        const parsed = new URL(value);
        return parsed.protocol === 'https:' && !parsed.username && !parsed.password;
      } catch {
        return false;
      }
    },
    {
      message: 'O endpoint de push deve ser uma URL HTTPS válida sem credenciais.',
    }
  );

export const registerPushSubscriptionSchema = z.object({
  endpoint: pushEndpointSchema,
  p256dh: z
    .string({ required_error: 'A chave pública p256dh é obrigatória.' })
    .trim()
    .min(20, 'Chave p256dh com comprimento inválido.')
    .max(512, 'Chave p256dh com comprimento inválido.')
    .regex(BASE64URL_REGEX, 'Chave p256dh deve estar em formato base64url válido.'),
  auth: z
    .string({ required_error: 'A chave auth é obrigatória.' })
    .trim()
    .min(10, 'Chave auth com comprimento inválido.')
    .max(256, 'Chave auth com comprimento inválido.')
    .regex(BASE64URL_REGEX, 'Chave auth deve estar em formato base64url válido.'),
  plataforma: pushPlatformEnum.default('web'),
  isPwaStandalone: z.boolean().default(false),
  userAgent: z
    .string()
    .trim()
    .max(255, 'User-Agent deve ter no máximo 255 caracteres.')
    .nullable()
    .optional(),
});

export type RegisterPushSubscriptionInput = z.infer<typeof registerPushSubscriptionSchema>;

export const deletePushSubscriptionSchema = z.object({
  endpoint: pushEndpointSchema,
});

export type DeletePushSubscriptionInput = z.infer<typeof deletePushSubscriptionSchema>;

export const updateNotificationPreferencesSchema = z
  .object({
    novasAtividades: z.boolean().optional(),
    avisosGerais: z.boolean().optional(),
    lembretesVespera: z.boolean().optional(),
    votacoes: z.boolean().optional(),
    oportunidades: z.boolean().optional(),
  })
  .refine(
    (data) =>
      data.novasAtividades !== undefined ||
      data.avisosGerais !== undefined ||
      data.lembretesVespera !== undefined ||
      data.votacoes !== undefined ||
      data.oportunidades !== undefined,
    {
      message: 'Informe ao menos uma preferência de notificação para atualizar.',
    }
  );

export type UpdateNotificationPreferencesInput = z.infer<
  typeof updateNotificationPreferencesSchema
>;

export const testPushSchema = z.object({
  endpoint: pushEndpointSchema.optional(),
});

export type TestPushInput = z.infer<typeof testPushSchema>;

/**
 * Query params para listagem paginada do Inbox de notificações (GET /api/notificacoes).
 */
export const listInboxNotificationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(20).default(5),
});

export type ListInboxNotificationsQuery = z.infer<typeof listInboxNotificationsQuerySchema>;

/**
 * Param de rota para marcar notificação individual como lida (PATCH /api/notificacoes/:id/lida).
 */
export const notificationIdParamSchema = z.object({
  id: z.string().uuid('ID da notificação deve ser um UUID válido.'),
});

export type NotificationIdParam = z.infer<typeof notificationIdParamSchema>;
