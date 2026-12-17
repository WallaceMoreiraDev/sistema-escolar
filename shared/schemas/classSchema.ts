import { z } from 'zod';

// ============================================================================
// Schemas Oficiais do Fluxo de Turmas (GEMINI.md - camelCase em Português)
// ============================================================================

export const anoTurmaEnum = z.enum(['1º', '2º', '3º'], {
  errorMap: () => ({ message: 'Selecione um ano válido (1º, 2º ou 3º).' }),
});

export const turnoTurmaEnum = z.enum(['Manhã', 'Tarde', 'Noite', 'Integral'], {
  errorMap: () => ({ message: 'Selecione um turno válido (Manhã, Tarde, Noite ou Integral).' }),
});

export const pedidoStatusEnum = z.enum(['pendente', 'aprovado', 'rejeitado'], {
  errorMap: () => ({ message: 'Status do pedido inválido.' }),
});

export const createClassRequestSchema = z.object({
  ano: anoTurmaEnum,
  turno: turnoTurmaEnum,
  curso: z
    .string({ required_error: 'O curso é obrigatório.' })
    .trim()
    .min(3, 'O curso deve ter no mínimo 3 caracteres.')
    .max(255, 'O curso deve ter no máximo 255 caracteres.'),
  localSala: z
    .string()
    .trim()
    .max(255, 'O local/sala deve ter no máximo 255 caracteres.')
    .optional()
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : null)),
  justificativa: z
    .string()
    .trim()
    .max(1000, 'A justificativa deve ter no máximo 1000 caracteres.')
    .optional()
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : null)),
});

export type CreateClassRequestInput = z.infer<typeof createClassRequestSchema>;
export type CreateClassRequestFormInput = z.input<typeof createClassRequestSchema>;

// ============================================================================
// Schemas de Moderação e Aprovação de Turma (Admin Geral - GEMINI.md)
// ============================================================================

export const approveClassRequestSchema = z.object({
  nomeOficial: z
    .string()
    .trim()
    .min(3, 'O nome oficial da turma deve ter no mínimo 3 caracteres.')
    .max(255, 'O nome oficial da turma deve ter no máximo 255 caracteres.')
    .optional()
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : undefined)),
  codigoConvite: z
    .string()
    .trim()
    .regex(
      /^[A-Za-z0-9]{6}$/,
      'O código de convite deve ter exatamente 6 caracteres alfanuméricos.'
    )
    .transform((val) => val.toUpperCase())
    .optional()
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : undefined)),
});

export const classRequestIdParamSchema = z.object({
  id: z.string().uuid('ID do pedido de turma inválido.'),
});

export const adminClassPaginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1, 'A página deve ser maior ou igual a 1.').default(1),
});

export type ApproveClassRequestInput = z.infer<typeof approveClassRequestSchema>;
export type ClassRequestIdParam = z.infer<typeof classRequestIdParamSchema>;
export type AdminClassPaginationQuery = z.infer<typeof adminClassPaginationQuerySchema>;

// ============================================================================
// Schemas de Ingresso na Turma via Código de Convite (Etapa 3 - GEMINI.md)
// ============================================================================

export const joinClassSchema = z.object({
  codigoConvite: z
    .string({ required_error: 'O código de convite é obrigatório.' })
    .trim()
    .regex(
      /^[A-Za-z0-9]{6}$/,
      'O código de convite deve ter exatamente 6 caracteres alfanuméricos.'
    )
    .transform((val) => val.toUpperCase()),
});

export type JoinClassInput = z.infer<typeof joinClassSchema>;

// ============================================================================
// Schemas da Gestão de Membros da Turma (Fase 1 - GEMINI.md)
// ============================================================================

export const classMembersPaginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1, 'A página deve ser maior ou igual a 1.').default(1),
  turmaId: z.string().uuid('ID da turma deve ser um UUID válido.').optional(),
});

export type ClassMembersPaginationQuery = z.infer<typeof classMembersPaginationQuerySchema>;

// ============================================================================
// Schemas da Moderação de Membros da Turma (Fase 2 - GEMINI.md)
// ============================================================================

export const classMemberIdParamSchema = z.object({
  id: z.string().uuid('ID do membro deve ser um UUID válido.'),
});

export type ClassMemberIdParam = z.infer<typeof classMemberIdParamSchema>;

// ============================================================================
// Schemas de Gestão de Turmas Ativas no Admin (Admin Geral)
// ============================================================================

export const classIdParamSchema = z.object({
  id: z.string().uuid('ID da turma deve ser um UUID válido.'),
});

export type ClassIdParam = z.infer<typeof classIdParamSchema>;

export const adminActiveClassesPaginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1, 'A página deve ser maior ou igual a 1.').default(1),
  limit: z.coerce.number().int().min(1, 'O limite deve ser no mínimo 1.').max(50, 'O limite máximo é 50.').default(5),
  statusCiclo: z.enum(['ativa', 'aguardando_virada', 'arquivada']).optional(),
});

export type AdminActiveClassesPaginationQuery = z.infer<typeof adminActiveClassesPaginationQuerySchema>;

// ============================================================================
// Schemas da Virada de Ciclo / Ano Letivo por Turma (P0.4)
// ============================================================================

export const statusCicloTurmaEnum = z.enum(['ativa', 'aguardando_virada', 'arquivada'], {
  errorMap: () => ({ message: 'Status de ciclo inválido.' }),
});

export const modoLiderancaCicloEnum = z.enum(['continuar', 'provisoria', 'transferir'], {
  errorMap: () => ({ message: 'Modo de liderança inválido.' }),
});

const optionalIsoUtcSchema = z
  .string()
  .refine((val) => !isNaN(Date.parse(val)), {
    message: 'Data inválida. Utilize o formato ISO 8601 UTC.',
  })
  .nullable()
  .optional();

export const archivePreviewQuerySchema = z.object({
  dataCorte: z
    .string()
    .refine((val) => !isNaN(Date.parse(val)), {
      message: 'A data de corte deve estar em formato ISO 8601 UTC válido.',
    })
    .optional(),
  turmaId: z.string().uuid('ID da turma deve ser um UUID válido.').optional(),
});

export const executeClassCycleSchema = z
  .object({
    turmaId: z.string().uuid('ID da turma deve ser um UUID válido.').optional(),
    nomeOficial: z
      .string({ required_error: 'O nome oficial da turma é obrigatório.' })
      .trim()
      .min(3, 'O nome oficial deve ter no mínimo 3 caracteres.')
      .max(255, 'O nome oficial deve ter no máximo 255 caracteres.'),
    ano: anoTurmaEnum.nullable().optional(),
    curso: z
      .string()
      .trim()
      .min(2, 'O curso deve ter no mínimo 2 caracteres.')
      .max(255, 'O curso deve ter no máximo 255 caracteres.')
      .nullable()
      .optional()
      .transform((val) => (val && val.length > 0 ? val : null)),
    cicloLetivo: z
      .string({ required_error: 'O ciclo letivo é obrigatório.' })
      .trim()
      .min(2, 'O ciclo letivo deve ter no mínimo 2 caracteres.')
      .max(20, 'O ciclo letivo deve ter no máximo 20 caracteres.'),
    turno: turnoTurmaEnum,
    localSala: z
      .string()
      .trim()
      .max(255, 'O local/sala deve ter no máximo 255 caracteres.')
      .nullable()
      .optional()
      .transform((val) => (val && val.length > 0 ? val : null)),
    dataCorteArquivamento: optionalIsoUtcSchema,
    removerLinkIds: z.array(z.string().uuid('ID de link inválido.')).max(50).optional().default([]),
    pedirReconfirmacaoSubgrupo: z.boolean().optional().default(false),
    gerarNovoCodigo: z.boolean().optional().default(false),
    modoLideranca: modoLiderancaCicloEnum.default('continuar'),
    novoLiderId: z.string().uuid('ID do novo líder deve ser um UUID válido.').nullable().optional(),
    liderAnteriorId: z.string().uuid('ID do líder anterior deve ser um UUID válido.').nullable().optional(),
  })
  .refine(
    (data) => data.modoLideranca !== 'transferir' || Boolean(data.novoLiderId),
    {
      message: 'Selecione o membro que assumirá a liderança da turma.',
      path: ['novoLiderId'],
    }
  );

export const updateClassCycleStatusSchema = z.object({
  turmaId: z.string().uuid('ID da turma deve ser um UUID válido.').optional(),
  statusCiclo: statusCicloTurmaEnum,
});

export const restoreArchivedEventsSchema = z
  .object({
    turmaId: z.string().uuid('ID da turma deve ser um UUID válido.').optional(),
    arquivadoEm: optionalIsoUtcSchema,
    eventoIds: z.array(z.string().uuid('ID de evento inválido.')).max(100).optional(),
  })
  .refine(
    (data) => Boolean(data.arquivadoEm) || (Array.isArray(data.eventoIds) && data.eventoIds.length > 0),
    {
      message: 'Informe o lote de arquivamento ou os eventos a restaurar.',
      path: ['arquivadoEm'],
    }
  );

export const reconfirmSubgroupSchema = z.object({
  subgrupo: z.enum(['GERAL', 'TURMA_A', 'TURMA_B'], {
    errorMap: () => ({ message: 'Subgrupo inválido.' }),
  }),
});

export const createClassCycleReportSchema = z.object({
  motivo: z
    .string({ required_error: 'O motivo é obrigatório.' })
    .trim()
    .min(10, 'Descreva o motivo com pelo menos 10 caracteres.')
    .max(500, 'O motivo deve ter no máximo 500 caracteres.'),
  detalhes: z
    .string()
    .trim()
    .max(1000, 'Os detalhes devem ter no máximo 1000 caracteres.')
    .nullable()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null)),
});

export const resolveClassCycleReportSchema = z.object({
  respostaAdmin: z
    .string()
    .trim()
    .max(1000, 'A resposta da administração deve ter no máximo 1000 caracteres.')
    .nullable()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null)),
});

export const listClassCycleReportsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  status: z.enum(['pendente', 'resolvido', 'todos']).default('pendente'),
});

export const listClassCycleAuditQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  turmaId: z.string().uuid('ID da turma deve ser um UUID válido.').optional(),
});

export const reportIdParamSchema = z.object({
  id: z.string().uuid('ID do reporte deve ser um UUID válido.'),
});

export const adminUpdateClassCycleSchema = z
  .object({
    statusCiclo: statusCicloTurmaEnum.optional(),
    novoLiderId: z.string().uuid('ID do novo líder deve ser um UUID válido.').nullable().optional(),
    liderAnteriorId: z.string().uuid('ID do líder anterior deve ser um UUID válido.').nullable().optional(),
  })
  .refine(
    (data) => Boolean(data.statusCiclo) || Boolean(data.novoLiderId),
    {
      message: 'Informe um novo status de ciclo ou o membro para transferência de liderança.',
    }
  );

