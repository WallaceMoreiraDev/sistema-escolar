import { z } from 'zod';
import { safeHttpUrlSchema } from './linkSchema';

export const eventoCategoriaEnum = z.enum(['Prova', 'Trabalho', 'Tarefa', 'Aviso'], {
  errorMap: () => ({ message: 'Categoria inválida. Opções válidas: Prova, Trabalho, Tarefa, Aviso.' }),
});

export type EventoCategoriaSchema = z.infer<typeof eventoCategoriaEnum>;

export const grupoDestinatarioEnum = z.enum(['TODOS', 'TURMA_A', 'TURMA_B'], {
  errorMap: () => ({ message: 'Grupo destinatário inválido. Opções válidas: TODOS, TURMA_A, TURMA_B.' }),
});

export type GrupoDestinatarioSchema = z.infer<typeof grupoDestinatarioEnum>;

/**
 * Schema de validação para links externos de apoio da atividade.
 */
export const eventLinkSchema = z.object({
  titulo: z
    .string({ required_error: 'O título do link é obrigatório.' })
    .trim()
    .min(1, 'O título do link deve ter no mínimo 1 caractere.')
    .max(100, 'O título do link deve ter no máximo 100 caracteres.'),
  url: safeHttpUrlSchema('A URL do link'),
});

export type EventLinkInput = z.infer<typeof eventLinkSchema>;

const optionalIsoDateSchema = z
  .string()
  .refine((val) => !isNaN(Date.parse(val)), {
    message: 'A data de referência deve estar em formato de data/hora válido (ISO 8601 UTC).',
  })
  .nullable()
  .optional();

/**
 * Schema de validação para criação de eventos da turma (POST /api/turmas/eventos).
 */
export const createEventSchema = z
  .object({
    materia: z
      .string({ required_error: 'A matéria é obrigatória.' })
      .trim()
      .min(2, 'A matéria deve ter no mínimo 2 caracteres.')
      .max(100, 'A matéria deve ter no máximo 100 caracteres.'),
    categoria: eventoCategoriaEnum,
    dataHoraLimite: z
      .string({ required_error: 'A data e horário limite são obrigatórios.' })
      .refine((val) => !isNaN(Date.parse(val)), {
        message: 'A data e horário limite devem estar em formato de data/hora válido (ISO 8601 UTC).',
      }),
    dataReferencia: optionalIsoDateSchema,
    descricao: z
      .string()
      .trim()
      .max(1000, 'A descrição deve ter no máximo 1000 caracteres.')
      .nullable()
      .optional(),
    anexoUrl: safeHttpUrlSchema('A URL do anexo')
      .nullable()
      .optional(),
    links: z
      .array(eventLinkSchema)
      .max(2, 'No máximo 2 links permitidos.')
      .optional()
      .default([]),
    grupoDestinatario: grupoDestinatarioEnum.default('TODOS'),
  })
  .refine(
    (data) => {
      if (!data.dataReferencia) return true;
      return new Date(data.dataReferencia).getTime() <= new Date(data.dataHoraLimite).getTime();
    },
    {
      message: 'A data de referência não pode ser posterior à data e horário limite.',
      path: ['dataReferencia'],
    }
  );

export type CreateEventInput = z.infer<typeof createEventSchema>;

/**
 * Schema de validação para atualização parcial de evento (PUT /api/turmas/eventos/:id).
 */
export const updateEventSchema = z
  .object({
    materia: z
      .string()
      .trim()
      .min(2, 'A matéria deve ter no mínimo 2 caracteres.')
      .max(100, 'A matéria deve ter no máximo 100 caracteres.')
      .optional(),
    categoria: eventoCategoriaEnum.optional(),
    dataHoraLimite: z
      .string()
      .refine((val) => !isNaN(Date.parse(val)), {
        message: 'A data e horário limite devem estar em formato de data/hora válido (ISO 8601 UTC).',
      })
      .optional(),
    dataReferencia: optionalIsoDateSchema,
    descricao: z
      .string()
      .trim()
      .max(1000, 'A descrição deve ter no máximo 1000 caracteres.')
      .nullable()
      .optional(),
    anexoUrl: safeHttpUrlSchema('A URL do anexo')
      .nullable()
      .optional(),
    links: z
      .array(eventLinkSchema)
      .max(2, 'No máximo 2 links permitidos.')
      .optional(),
    grupoDestinatario: grupoDestinatarioEnum.optional(),
  })
  .refine(
    (data) => {
      if (!data.dataReferencia || !data.dataHoraLimite) return true;
      return new Date(data.dataReferencia).getTime() <= new Date(data.dataHoraLimite).getTime();
    },
    {
      message: 'A data de referência não pode ser posterior à data e horário limite.',
      path: ['dataReferencia'],
    }
  );

export type UpdateEventInput = z.infer<typeof updateEventSchema>;

/**
 * Schema de validação de parâmetro de rota :id do evento.
 */
export const eventIdParamSchema = z.object({
  id: z.string().uuid('ID do evento deve ser um UUID válido.'),
});

export type EventIdParam = z.infer<typeof eventIdParamSchema>;

/**
 * Schema de validação para rotas de anexos compostas por :id (evento) e :anexoId.
 */
export const attachmentParamSchema = z.object({
  id: z.string().uuid('ID do evento deve ser um UUID válido.'),
  anexoId: z.string().uuid('ID do anexo deve ser um UUID válido.'),
});

export type AttachmentParam = z.infer<typeof attachmentParamSchema>;

/**
 * Schema de validação de query params para listagem de eventos por período (GET /api/turmas/eventos).
 * REGRA CRÍTICA DE DOMÍNIO (GEMINI.md Seção 1 e Seção 9):
 * Limite matemático estrito de diferença máxima de 45 dias entre startDate e endDate.
 */
export const listEventsQuerySchema = z
  .object({
    startDate: z
      .string({ required_error: 'startDate é obrigatório.' })
      .refine((val) => !isNaN(Date.parse(val)), {
        message: 'startDate deve ser uma data válida.',
      }),
    endDate: z
      .string({ required_error: 'endDate é obrigatório.' })
      .refine((val) => !isNaN(Date.parse(val)), {
        message: 'endDate deve ser uma data válida.',
      }),
    turmaId: z
      .string()
      .uuid('turmaId deve ser um UUID válido.')
      .optional(),
    incluirArquivados: z
      .enum(['true', 'false'])
      .optional()
      .transform((val) => val === 'true'),
  })
  .refine(
    (data) => new Date(data.endDate).getTime() >= new Date(data.startDate).getTime(),
    {
      message: 'endDate deve ser posterior ou igual a startDate.',
      path: ['endDate'],
    }
  )
  .refine(
    (data) => {
      const start = new Date(data.startDate).getTime();
      const end = new Date(data.endDate).getTime();
      const diffMs = end - start;
      const diffDays = diffMs / (1000 * 60 * 60 * 24);
      return diffDays <= 45;
    },
    {
      message: 'O intervalo entre startDate e endDate não pode exceder 45 dias.',
      path: ['endDate'],
    }
  );

export type ListEventsQuery = z.infer<typeof listEventsQuerySchema>;

/**
 * Schema de validação de query params para listagem paginada de gestão de eventos (GET /api/turmas/eventos/gestao).
 * Permite que líderes e administradores visualizem todo o histórico de atividades da turma.
 */
export const listAdminEventsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(20).default(5),
  turmaId: z.string().uuid('ID da turma deve ser um UUID válido.').optional(),
  incluirArquivados: z
    .enum(['true', 'false'])
    .optional()
    .transform((val) => val === 'true'),
});

export type ListAdminEventsQuery = z.infer<typeof listAdminEventsQuerySchema>;

/**
 * Schema de validação para o Cadastro Relâmpago (POST /api/turmas/eventos/extrair-texto).
 */
export const extractEventTextSchema = z.object({
  texto: z
    .string({ required_error: 'O texto da atividade é obrigatório.' })
    .trim()
    .min(5, 'Descreva a atividade com pelo menos 5 caracteres.')
    .max(2000, 'O texto deve ter no máximo 2000 caracteres.'),
  referenceNowIso: z
    .string({ required_error: 'A data de referência atual é obrigatória.' })
    .refine((val) => !isNaN(Date.parse(val)), {
      message: 'A data de referência deve estar em formato ISO 8601 UTC válido.',
    }),
  timeZone: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .default('America/Sao_Paulo'),
});

export type ExtractEventTextInput = z.infer<typeof extractEventTextSchema>;

// ============================================================================
// Schemas Legados de Formulário (Preservados para compatibilidade do Frontend)
// ============================================================================

export const eventSchema = z.object({
  subject: z.string().min(2, 'A matéria deve ter no mínimo 2 caracteres'),
  category: z.enum(['Prova', 'Trabalho', 'Tarefa', 'Lembrete'], {
    required_error: 'Selecione uma categoria',
  }),
  dueDate: z.string().min(1, 'A data e horário limite são obrigatórios'),
  description: z.string().optional(),
  attachment: z.any().optional(),
});

export type EventFormValues = z.infer<typeof eventSchema>;
