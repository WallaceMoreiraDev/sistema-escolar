import { Hono } from 'hono';
import { AdminClassController } from '../controllers/adminClassController';
import { AdminStatsController } from '../controllers/adminStatsController';
import { AdminSystemController } from '../controllers/adminSystemController';
import { ClassCycleController } from '../controllers/classCycleController';
import { GremioController } from '../controllers/gremioController';
import { PlatformAnnouncementController } from '../controllers/platformAnnouncementController';
import { authMiddleware, Variables } from '../middlewares/authMiddleware';
import { requireRole } from '../middlewares/roleMiddleware';
import {
  validateBody,
  validateParam,
  validateQuery,
} from '../middlewares/validationMiddleware';
import {
  adminClassPaginationQuerySchema,
  approveClassRequestSchema,
  classRequestIdParamSchema,
  adminActiveClassesPaginationQuerySchema,
  classIdParamSchema,
  adminUpdateClassCycleSchema,
  listClassCycleReportsQuerySchema,
  reportIdParamSchema,
  resolveClassCycleReportSchema,
} from '@shared/schemas/classSchema';
import {
  adminGrowthQuerySchema,
  adminStatsQuerySchema,
  announcementIdParamSchema,
  announcementPaginationQuerySchema,
  createPlatformAnnouncementSchema,
  updatePlatformAnnouncementSchema,
} from '@shared/schemas/platformAnnouncementSchema';
import { listSecurityIncidentsQuerySchema } from '@shared/schemas/systemHealthSchema';
import { updateGremioAdminSchema } from '@shared/schemas/gremioSchema';

const adminRoutes = new Hono<{ Variables: Variables }>();

// Todas as rotas administrativas exigem autenticação e perfil ADMIN
adminRoutes.use('*', authMiddleware, requireRole(['ADMIN']));

// GET /api/admin/pedidos-turma - Listagem de solicitações pendentes (FIFO, 5 por página)
adminRoutes.get(
  '/pedidos-turma',
  validateQuery(adminClassPaginationQuerySchema),
  AdminClassController.listPending
);

// POST /api/admin/pedidos-turma/:id/aprovar - Aprovação da solicitação e criação da turma
adminRoutes.post(
  '/pedidos-turma/:id/aprovar',
  validateParam(classRequestIdParamSchema),
  validateBody(approveClassRequestSchema),
  AdminClassController.approveRequest
);

// DELETE /api/admin/pedidos-turma/:id - Rejeição da solicitação da turma
adminRoutes.delete(
  '/pedidos-turma/:id',
  validateParam(classRequestIdParamSchema),
  AdminClassController.rejectRequest
);

// GET /api/admin/turmas - Listagem de turmas ativas com paginação
adminRoutes.get(
  '/turmas',
  validateQuery(adminActiveClassesPaginationQuerySchema),
  AdminClassController.listActiveClasses
);

// GET /api/admin/turmas/:id - Detalhes cadastrais de uma turma ativa
adminRoutes.get(
  '/turmas/:id',
  validateParam(classIdParamSchema),
  AdminClassController.getClassDetails
);

// DELETE /api/admin/turmas/:id - Exclusão/destruição de turma ativa e desvinculação de membros
adminRoutes.delete(
  '/turmas/:id',
  validateParam(classIdParamSchema),
  AdminClassController.deleteClass
);

// POST /api/admin/manutencao/expurgar-anexos - Auto-expurgo de anexos de atividades expiradas há mais de 7 dias
adminRoutes.post(
  '/manutencao/expurgar-anexos',
  AdminClassController.expurgateAttachments
);

// GET /api/admin/estatisticas - Métricas agregadas globais ou filtradas por turma (apenas ADMIN)
adminRoutes.get(
  '/estatisticas',
  validateQuery(adminStatsQuerySchema),
  AdminStatsController.getStats
);

// GET /api/admin/estatisticas/crescimento - Crescimento e série diária por período (apenas ADMIN)
adminRoutes.get(
  '/estatisticas/crescimento',
  validateQuery(adminGrowthQuerySchema),
  AdminStatsController.getGrowth
);

// GET /api/admin/comunicados - Listagem paginada do CMS dinâmico (apenas ADMIN)
adminRoutes.get(
  '/comunicados',
  validateQuery(announcementPaginationQuerySchema),
  PlatformAnnouncementController.listAdmin
);

// POST /api/admin/comunicados - Criação de banner/modal dinâmico (apenas ADMIN)
adminRoutes.post(
  '/comunicados',
  validateBody(createPlatformAnnouncementSchema),
  PlatformAnnouncementController.create
);

// PUT /api/admin/comunicados/:id - Atualização de comunicado dinâmico (apenas ADMIN)
adminRoutes.put(
  '/comunicados/:id',
  validateParam(announcementIdParamSchema),
  validateBody(updatePlatformAnnouncementSchema),
  PlatformAnnouncementController.update
);

// DELETE /api/admin/comunicados/:id - Exclusão de comunicado dinâmico (apenas ADMIN)
adminRoutes.delete(
  '/comunicados/:id',
  validateParam(announcementIdParamSchema),
  PlatformAnnouncementController.delete
);

// POST /api/admin/sistema/diagnostico - Diagnóstico em tempo real dos serviços críticos (apenas ADMIN)
adminRoutes.post(
  '/sistema/diagnostico',
  AdminSystemController.runDiagnostics
);

// GET /api/admin/sistema/incidentes - Log paginado de bloqueios de moderação e anti-abuso (apenas ADMIN)
adminRoutes.get(
  '/sistema/incidentes',
  validateQuery(listSecurityIncidentsQuerySchema),
  AdminSystemController.listIncidents
);

// PATCH /api/admin/turmas/:id/ciclo - Intervenção administrativa de ciclo/liderança
adminRoutes.patch(
  '/turmas/:id/ciclo',
  validateParam(classIdParamSchema),
  validateBody(adminUpdateClassCycleSchema),
  ClassCycleController.adminUpdateClassCycle
);

// GET /api/admin/reportes-ciclo - Listagem paginada de reportes de contestação de ciclo
adminRoutes.get(
  '/reportes-ciclo',
  validateQuery(listClassCycleReportsQuerySchema),
  ClassCycleController.listAdminReports
);

// PATCH /api/admin/reportes-ciclo/:id/resolver - Marca reporte como resolvido
adminRoutes.patch(
  '/reportes-ciclo/:id/resolver',
  validateParam(reportIdParamSchema),
  validateBody(resolveClassCycleReportSchema),
  ClassCycleController.resolveAdminReport
);

// PATCH /api/admin/gremio - Ativa/desativa o espaço do Grêmio e define o líder principal (apenas ADMIN)
adminRoutes.patch(
  '/gremio',
  validateBody(updateGremioAdminSchema),
  GremioController.updateAdminConfig
);

export { adminRoutes };

