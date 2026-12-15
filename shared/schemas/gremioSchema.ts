import { z } from 'zod';
import { safeHttpUrlSchema } from './linkSchema';
import { avisoBadgeEnum, noticeLinkSchema } from './noticeSchema';

export const gremioThemeColorEnum = z.enum([
  'rubi',
  'azul',
  'esmeralda',
  'violeta',
  'ambar',
  'indigo',
]);

export const gremioPillarSchema = z.object({
  titulo: z
    .string({ required_error: 'O título do pilar é obrigatório.' })
    .trim()
    .min(2, 'O título deve ter no mínimo 2 caracteres.')
    .max(60, 'O título deve ter no máximo 60 caracteres.'),
  descricao: z
    .string({ required_error: 'A descrição do pilar é obrigatória.' })
    .trim()
    .min(4, 'A descrição deve ter no mínimo 4 caracteres.')
    .max(180, 'A descrição deve ter no máximo 180 caracteres.'),
});

export const gremioLinkSchema = z.object({
  titulo: z
    .string({ required_error: 'O título do link é obrigatório.' })
    .trim()
    .min(1, 'O título do link deve ter no mínimo 1 caractere.')
    .max(60, 'O título do link deve ter no máximo 60 caracteres.'),
  url: safeHttpUrlSchema('A URL do link'),
});

export const updateGremioAdminSchema = z
  .object({
    ativo: z.boolean().optional(),
    liderPrincipalId: z.string().uuid('ID do líder inválido.').nullable().optional(),
  })
  .refine(
    (data) => data.ativo !== undefined || data.liderPrincipalId !== undefined,
    {
      message: 'Informe ao menos um campo para atualizar.',
    }
  );

export const updateGremioProfileSchema = z
  .object({
    nome: z
      .string({ required_error: 'O nome da entidade é obrigatório.' })
      .trim()
      .min(3, 'O nome deve ter no mínimo 3 caracteres.')
      .max(80, 'O nome deve ter no máximo 80 caracteres.'),
    nomeChapa: z
      .string()
      .trim()
      .max(80, 'O nome da chapa deve ter no máximo 80 caracteres.')
      .nullable()
      .optional(),
    bio: z
      .string()
      .trim()
      .max(400, 'A bio deve ter no máximo 400 caracteres.')
      .nullable()
      .optional(),
    temaCor: gremioThemeColorEnum.default('rubi'),
    links: z
      .array(gremioLinkSchema)
      .max(2, 'No máximo 2 links oficiais são permitidos.')
      .default([]),
    mostrarPilares: z.boolean().default(true),
    pilares: z
      .array(gremioPillarSchema)
      .max(3, 'No máximo 3 pilares são permitidos.')
      .default([]),
    mostrarDiretoria: z.boolean().default(true),
    mostrarOuvidoria: z.boolean().default(false),
    ouvidoriaTitulo: z
      .string()
      .trim()
      .max(80, 'O título da ouvidoria deve ter no máximo 80 caracteres.')
      .nullable()
      .optional(),
    ouvidoriaDescricao: z
      .string()
      .trim()
      .max(220, 'A descrição da ouvidoria deve ter no máximo 220 caracteres.')
      .nullable()
      .optional(),
    ouvidoriaUrl: z
      .union([z.literal(''), safeHttpUrlSchema('O link da ouvidoria')])
      .nullable()
      .optional(),
  })
  .transform((data) => ({
    ...data,
    ouvidoriaUrl: data.ouvidoriaUrl ? data.ouvidoriaUrl : null,
  }));

export const createGremioRoleSchema = z.object({
  nome: z
    .string({ required_error: 'O nome do cargo é obrigatório.' })
    .trim()
    .min(2, 'O nome do cargo deve ter no mínimo 2 caracteres.')
    .max(60, 'O nome do cargo deve ter no máximo 60 caracteres.'),
  ordem: z.coerce.number().int().min(0).max(999).default(0),
  podePublicarAvisos: z.boolean().default(false),
  podeCriarEnquetes: z.boolean().default(false),
  podeEditarPerfil: z.boolean().default(false),
  podeGerenciarMembros: z.boolean().default(false),
});

export const updateGremioRoleSchema = createGremioRoleSchema;

export const addGremioMemberSchema = z.object({
  usuarioId: z.string().uuid('Selecione um aluno válido.'),
  cargoId: z.string().uuid('Selecione um cargo válido.'),
});

export const updateGremioMemberSchema = z.object({
  cargoId: z.string().uuid('Selecione um cargo válido.'),
});

export const gremioEntityIdParamSchema = z.object({
  id: z.string().uuid('ID inválido.'),
});

export const searchGremioUsersQuerySchema = z.object({
  q: z
    .string({ required_error: 'Informe ao menos 2 caracteres para buscar.' })
    .trim()
    .min(2, 'Digite pelo menos 2 caracteres.')
    .max(80, 'Termo de busca muito longo.'),
});

export const createGremioNoticeSchema = z.object({
  titulo: z
    .string()
    .trim()
    .min(5, 'O título deve ter no mínimo 5 caracteres.')
    .max(255, 'O título deve ter no máximo 255 caracteres.'),
  mensagem: z
    .string()
    .trim()
    .min(10, 'A mensagem deve ter no mínimo 10 caracteres.')
    .max(5000, 'A mensagem deve ter no máximo 5000 caracteres.'),
  badgeDestaque: avisoBadgeEnum,
  links: z
    .array(noticeLinkSchema)
    .max(2, 'No máximo 2 links são permitidos.')
    .default([]),
});

export type UpdateGremioAdminInput = z.infer<typeof updateGremioAdminSchema>;
export type UpdateGremioProfileInput = z.infer<typeof updateGremioProfileSchema>;
export type CreateGremioRoleInput = z.infer<typeof createGremioRoleSchema>;
export type UpdateGremioRoleInput = z.infer<typeof updateGremioRoleSchema>;
export type AddGremioMemberInput = z.infer<typeof addGremioMemberSchema>;
export type UpdateGremioMemberInput = z.infer<typeof updateGremioMemberSchema>;
export type GremioEntityIdParam = z.infer<typeof gremioEntityIdParamSchema>;
export type SearchGremioUsersQuery = z.infer<typeof searchGremioUsersQuerySchema>;
export type CreateGremioNoticeInput = z.infer<typeof createGremioNoticeSchema>;
