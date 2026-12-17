import { Hono } from 'hono';
import { ClassController } from '../controllers/classController';
import { ClassCycleController } from '../controllers/classCycleController';
import { authMiddleware, Variables } from '../middlewares/authMiddleware';
import { requireRole } from '../middlewares/roleMiddleware';
import {
  validateBody,
  validateQuery,
  validateParam,
} from '../middlewares/validationMiddleware';
import {
  createClassRequestSchema,
  joinClassSchema,
  classMembersPaginationQuerySchema,
  classMemberIdParamSchema,
  archivePreviewQuerySchema,
  executeClassCycleSchema,
  updateClassCycleStatusSchema,
  restoreArchivedEventsSchema,
  listClassCycleAuditQuerySchema,
  reconfirmSubgroupSchema,
  createClassCycleReportSchema,
} from '@shared/schemas/classSchema';

const classRoutes = new Hono<{ Variables: Variables }>();

// Todas as rotas de turmas exigem autenticação prévia
classRoutes.use('*', authMiddleware);

// POST /api/turmas/pedidos - Solicitação de nova turma pelo aluno
classRoutes.post(
  '/pedidos',
  validateBody(createClassRequestSchema),
  ClassController.createRequest
);

// GET /api/turmas/pedidos/meu - Consulta a solicitação pendente do aluno autenticado
classRoutes.get(
  '/pedidos/meu',
  ClassController.getMyPendingRequest
);

// DELETE /api/turmas/pedidos/meu - Cancelamento da solicitação pendente pelo aluno
classRoutes.delete(
  '/pedidos/meu',
  ClassController.cancelMyPendingRequest
);

// POST /api/turmas/entrar - Entrada na turma via código de convite pelo aluno
classRoutes.post(
  '/entrar',
  validateBody(joinClassSchema),
  ClassController.joinByCode
);

// GET /api/turmas/membros - Listagem dos membros da turma do usuário autenticado
classRoutes.get(
  '/membros',
  validateQuery(classMembersPaginationQuerySchema),
  ClassController.listMembers
);

// PATCH /api/turmas/membros/:id/promover - Promove membro a líder
classRoutes.patch(
  '/membros/:id/promover',
  requireRole(['LIDER', 'ADMIN']),
  validateParam(classMemberIdParamSchema),
  ClassController.promoteMember
);

// PATCH /api/turmas/membros/:id/rebaixar - Rebaixa líder a aluno
classRoutes.patch(
  '/membros/:id/rebaixar',
  requireRole(['LIDER', 'ADMIN']),
  validateParam(classMemberIdParamSchema),
  ClassController.demoteMember
);

// DELETE /api/turmas/membros/:id - Expulsa aluno da turma
classRoutes.delete(
  '/membros/:id',
  requireRole(['LIDER', 'ADMIN']),
  validateParam(classMemberIdParamSchema),
  ClassController.expelMember
);

// POST /api/turmas/sair - Desvinculação voluntária da turma pelo usuário autenticado
classRoutes.post(
  '/sair',
  ClassController.leaveClass
);

// === Rotas da Virada de Ciclo / Ano Letivo ===

// GET /api/turmas/ciclo/previa-arquivamento - Prévia de eventos para arquivar + lotes disponíveis
classRoutes.get(
  '/ciclo/previa-arquivamento',
  requireRole(['LIDER', 'ADMIN']),
  validateQuery(archivePreviewQuerySchema),
  ClassCycleController.getArchivePreview
);

// POST /api/turmas/ciclo/virada - Executa virada de ciclo transacional
classRoutes.post(
  '/ciclo/virada',
  requireRole(['LIDER', 'ADMIN']),
  validateBody(executeClassCycleSchema),
  ClassCycleController.executeCycle
);

// PATCH /api/turmas/ciclo/status - Pausa, retoma ou arquiva o ciclo da turma
classRoutes.patch(
  '/ciclo/status',
  requireRole(['LIDER', 'ADMIN']),
  validateBody(updateClassCycleStatusSchema),
  ClassCycleController.updateStatus
);

// POST /api/turmas/ciclo/restaurar-eventos - Restaura lote de eventos arquivados
classRoutes.post(
  '/ciclo/restaurar-eventos',
  requireRole(['LIDER', 'ADMIN']),
  validateBody(restoreArchivedEventsSchema),
  ClassCycleController.restoreEvents
);

// GET /api/turmas/ciclo/auditoria - Histórico de virada e alterações de ciclo
classRoutes.get(
  '/ciclo/auditoria',
  requireRole(['LIDER', 'ADMIN']),
  validateQuery(listClassCycleAuditQuerySchema),
  ClassCycleController.listAuditLogs
);

// POST /api/turmas/ciclo/reconfirmar-subgrupo - Aluno confirma A/B/Geral no ciclo atual
classRoutes.post(
  '/ciclo/reconfirmar-subgrupo',
  validateBody(reconfirmSubgroupSchema),
  ClassCycleController.reconfirmSubgroup
);

// GET /api/turmas/ciclo/reportes/meu - Consulta se o aluno já possui reporte pendente
classRoutes.get(
  '/ciclo/reportes/meu',
  ClassCycleController.getMyPendingReport
);

// POST /api/turmas/ciclo/reportes - Envia reporte leve de contestação para o Admin Geral
classRoutes.post(
  '/ciclo/reportes',
  validateBody(createClassCycleReportSchema),
  ClassCycleController.createReport
);

export { classRoutes };

