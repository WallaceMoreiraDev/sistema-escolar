import { Hono } from 'hono';
import { PlatformAnnouncementController } from '../controllers/platformAnnouncementController';
import { authMiddleware, Variables } from '../middlewares/authMiddleware';
import { validateParam } from '../middlewares/validationMiddleware';
import { announcementIdParamSchema } from '@shared/schemas/platformAnnouncementSchema';

const announcementRoutes = new Hono<{ Variables: Variables }>();

// Todas as rotas de comunicados ativos exigem autenticação prévia (RLS filtra elegibilidade)
announcementRoutes.use('*', authMiddleware);

// GET /api/comunicados-ativos - Banners (máx 3) e modal (máx 1) elegíveis ao usuário
announcementRoutes.get('/', PlatformAnnouncementController.listActive);

// POST /api/comunicados-ativos/:id/dispensar - Dispensa idempotente cross-device
announcementRoutes.post(
  '/:id/dispensar',
  validateParam(announcementIdParamSchema),
  PlatformAnnouncementController.dismiss
);

export { announcementRoutes };
