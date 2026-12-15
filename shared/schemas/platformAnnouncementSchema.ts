import { z } from 'zod';

/**
 * Schemas Zod compartilhados (SSOT) para Estatísticas Admin e Comunicados Dinâmicos da Plataforma.
 */

export const adminStatsQuerySchema = z.object({
  turmaId: z.string().uuid('ID da turma deve ser um UUID válido.').optional(),
});

export type AdminStatsQuery = z.infer<typeof adminStatsQuerySchema>;

export const announcementTypeEnum = z.enum(['BANNER', 'MODAL'], {
  errorMap: () => ({ message: 'Tipo de comunicado inválido. Escolha BANNER ou MODAL.' }),
});

export const announcementStyleEnum = z.enum(['info', 'destaque', 'alerta'], {
  errorMap: () => ({ message: 'Estilo inválido. Escolha info, destaque ou alerta.' }),
});

export const announcementAudienceEnum = z.enum(
  ['TODOS', 'COM_TURMA', 'SEM_TURMA', 'APENAS_LIDERES', 'TURMA_ESPECIFICA'],
  {
    errorMap: () => ({
      message:
        'Público-alvo inválido. Opções válidas: TODOS, COM_TURMA, SEM_TURMA, APENAS_LIDERES ou TURMA_ESPECIFICA.',
    }),
  }
);

/**
 * Validação estrita anti-XSS para URL de CTA de comunicados da plataforma:
 * Aceita apenas:
 * 1. URL HTTPS externa válida (<= 500 chars, sem espaços, sem credenciais embutidas); OU
 * 2. Rota interna `/app/...` (<= 500 chars, sem espaços, sem `//`, sem `\`, sem caracteres de controle).
 */
export const announcementCtaUrlSchema = z
  .string()
  .trim()
  .max(500, 'A URL do botão deve ter no máximo 500 caracteres.')
  .refine((val) => !/\s/.test(val), {
    message: 'A URL do botão não pode conter espaços.',
  })
  .refine(
    (val) => {
      // eslint-disable-next-line no-control-regex
      if (/[\u0000-\u001F\u007F]/.test(val) || val.includes('\\')) {
        return false;
      }

      if (val.startsWith('/app/')) {
        return val.length > 5 && !val.includes('//');
      }

      if (val.startsWith('https://')) {
        try {
          const parsed = new URL(val);
          return parsed.protocol === 'https:' && !parsed.username && !parsed.password;
        } catch {
          return false;
        }
      }

      return false;
    },
    {
      message: 'A URL do botão deve iniciar com https:// ou ser uma rota interna /app/... válida.',
    }
  );

const optionalIsoDateSchema = z
  .string()
  .trim()
  .refine((val) => !isNaN(Date.parse(val)), {
    message: 'A data de expiração deve estar em formato ISO 8601 UTC válido.',
  })
  .nullable()
  .optional();

const platformAnnouncementBaseObject = z.object({
  tipo: announcementTypeEnum,
  estilo: announcementStyleEnum.default('info'),
  titulo: z
    .string({ required_error: 'O título é obrigatório.' })
    .trim()
    .min(3, 'O título deve ter no mínimo 3 caracteres.')
    .max(120, 'O título deve ter no máximo 120 caracteres.'),
  mensagem: z
    .string({ required_error: 'A mensagem é obrigatória.' })
    .trim()
    .min(5, 'A mensagem deve ter no mínimo 5 caracteres.')
    .max(1500, 'A mensagem deve ter no máximo 1500 caracteres.'),
  ctaLabel: z
    .string()
    .trim()
    .min(2, 'O rótulo do botão deve ter no mínimo 2 caracteres.')
    .max(40, 'O rótulo do botão deve ter no máximo 40 caracteres.')
    .nullable()
    .optional(),
  ctaUrl: announcementCtaUrlSchema.nullable().optional(),
  publicoAlvo: announcementAudienceEnum.default('TODOS'),
  turmaId: z.string().uuid('ID da turma deve ser um UUID válido.').nullable().optional(),
  dispensavel: z.boolean().default(true),
  ativo: z.boolean().default(true),
  expiraEm: optionalIsoDateSchema,
});

export const createPlatformAnnouncementSchema = platformAnnouncementBaseObject.superRefine(
  (data, ctx) => {
    if (data.publicoAlvo === 'TURMA_ESPECIFICA') {
      if (!data.turmaId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['turmaId'],
          message: 'Selecione uma turma quando o público-alvo for TURMA_ESPECIFICA.',
        });
      }
    } else if (data.turmaId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['turmaId'],
        message: 'turmaId só deve ser informado quando publicoAlvo for TURMA_ESPECIFICA.',
      });
    }

    const hasLabel = Boolean(data.ctaLabel);
    const hasUrl = Boolean(data.ctaUrl);
    if (hasLabel !== hasUrl) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [hasLabel ? 'ctaUrl' : 'ctaLabel'],
        message: 'ctaLabel e ctaUrl devem ser informados em conjunto.',
      });
    }
  }
);

export type CreatePlatformAnnouncementInput = z.infer<typeof createPlatformAnnouncementSchema>;

export const updatePlatformAnnouncementSchema = z
  .object({
    tipo: announcementTypeEnum.optional(),
    estilo: announcementStyleEnum.optional(),
    titulo: z
      .string()
      .trim()
      .min(3, 'O título deve ter no mínimo 3 caracteres.')
      .max(120, 'O título deve ter no máximo 120 caracteres.')
      .optional(),
    mensagem: z
      .string()
      .trim()
      .min(5, 'A mensagem deve ter no mínimo 5 caracteres.')
      .max(1500, 'A mensagem deve ter no máximo 1500 caracteres.')
      .optional(),
    ctaLabel: z
      .string()
      .trim()
      .min(2, 'O rótulo do botão deve ter no mínimo 2 caracteres.')
      .max(40, 'O rótulo do botão deve ter no máximo 40 caracteres.')
      .nullable()
      .optional(),
    ctaUrl: announcementCtaUrlSchema.nullable().optional(),
    publicoAlvo: announcementAudienceEnum.optional(),
    turmaId: z.string().uuid('ID da turma deve ser um UUID válido.').nullable().optional(),
    dispensavel: z.boolean().optional(),
    ativo: z.boolean().optional(),
    expiraEm: optionalIsoDateSchema,
  })
  .superRefine((data, ctx) => {
    if (data.publicoAlvo !== undefined) {
      if (data.publicoAlvo === 'TURMA_ESPECIFICA' && !data.turmaId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['turmaId'],
          message: 'Selecione uma turma quando o público-alvo for TURMA_ESPECIFICA.',
        });
      }
      if (data.publicoAlvo !== 'TURMA_ESPECIFICA' && data.turmaId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['turmaId'],
          message: 'turmaId só deve ser informado quando publicoAlvo for TURMA_ESPECIFICA.',
        });
      }
    }

    if (data.ctaLabel !== undefined && data.ctaUrl !== undefined) {
      const hasLabel = Boolean(data.ctaLabel);
      const hasUrl = Boolean(data.ctaUrl);
      if (hasLabel !== hasUrl) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [hasLabel ? 'ctaUrl' : 'ctaLabel'],
          message: 'ctaLabel e ctaUrl devem ser informados em conjunto.',
        });
      }
    }
  });

export type UpdatePlatformAnnouncementInput = z.infer<typeof updatePlatformAnnouncementSchema>;

export const announcementIdParamSchema = z.object({
  id: z.string().uuid('ID do comunicado deve ser um UUID válido.'),
});

export type AnnouncementIdParam = z.infer<typeof announcementIdParamSchema>;

export const announcementPaginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(20).default(5),
});

export type AnnouncementPaginationQuery = z.infer<typeof announcementPaginationQuerySchema>;

/**
 * Query params para métricas de crescimento por período (GET /api/admin/estatisticas/crescimento).
 * Regra de escalabilidade (GEMINI.md Seção 9): intervalo máximo de 366 dias.
 */
export const adminGrowthQuerySchema = z
  .object({
    startDate: z
      .string({ required_error: 'startDate é obrigatório.' })
      .refine((val) => !Number.isNaN(Date.parse(val)), {
        message: 'startDate deve estar em formato ISO 8601 UTC válido.',
      }),
    endDate: z
      .string({ required_error: 'endDate é obrigatório.' })
      .refine((val) => !Number.isNaN(Date.parse(val)), {
        message: 'endDate deve estar em formato ISO 8601 UTC válido.',
      }),
    turmaId: z.string().uuid('turmaId deve ser um UUID válido.').optional(),
  })
  .refine((data) => new Date(data.endDate).getTime() >= new Date(data.startDate).getTime(), {
    message: 'endDate deve ser posterior ou igual a startDate.',
    path: ['endDate'],
  })
  .refine(
    (data) => {
      const diffDays =
        (new Date(data.endDate).getTime() - new Date(data.startDate).getTime()) /
        (1000 * 60 * 60 * 24);
      return diffDays <= 366;
    },
    {
      message: 'O intervalo máximo permitido para consulta de crescimento é de 366 dias.',
      path: ['endDate'],
    }
  );

export type AdminGrowthQuery = z.infer<typeof adminGrowthQuerySchema>;
