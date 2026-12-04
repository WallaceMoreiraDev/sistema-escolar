import { Hono } from 'hono';
import { NoticeController } from '../controllers/noticeController';
import { authMiddleware, Variables } from '../middlewares/authMiddleware';
import { requireRole } from '../middlewares/roleMiddleware';
import {
  validateBody,
  validateParam,
  validateQuery,
} from '../middlewares/validationMiddleware';
import {
  createNoticeSchema,
  updateNoticeSchema,
  noticeIdParamSchema,
  noticeAttachmentParamSchema,
  noticePaginationQuerySchema,
} from '@shared/schemas/noticeSchema';
import { attachmentDownloadQuerySchema } from '@shared/schemas/attachmentSchema';

const noticeRoutes = new Hono<{ Variables: Variables }>();

// Todas as rotas do Mural exigem autenticação prévia
noticeRoutes.use('*', authMiddleware);

// GET /api/avisos - Listagem paginada (acesso livre para qualquer usuário autenticado)
noticeRoutes.get(
  '/',
  validateQuery(noticePaginationQuerySchema),
  NoticeController.list
);

// GET /api/avisos/:id - Detalhes do aviso (acesso livre para qualquer usuário autenticado)
noticeRoutes.get(
  '/:id',
  validateParam(noticeIdParamSchema),
  NoticeController.getById
);

// POST /api/avisos - Criação de aviso (apenas ADMIN)
noticeRoutes.post(
  '/',
  requireRole(['ADMIN']),
  validateBody(createNoticeSchema),
  NoticeController.create
);

// PUT /api/avisos/:id - Edição de aviso (apenas ADMIN)
noticeRoutes.put(
  '/:id',
  requireRole(['ADMIN']),
  validateParam(noticeIdParamSchema),
  validateBody(updateNoticeSchema),
  NoticeController.update
);

// POST /api/avisos/:id/imagem - Upload legado de imagem de destaque (apenas ADMIN, mantido para zero downtime)
noticeRoutes.post(
  '/:id/imagem',
  requireRole(['ADMIN']),
  validateParam(noticeIdParamSchema),
  NoticeController.uploadImage
);

// DELETE /api/avisos/:id/imagem - Remoção legada de imagem de destaque (apenas ADMIN, mantida para zero downtime)
noticeRoutes.delete(
  '/:id/imagem',
  requireRole(['ADMIN']),
  validateParam(noticeIdParamSchema),
  NoticeController.removeImage
);

// POST /api/avisos/:id/anexos - Upload de anexo físico do aviso (apenas ADMIN)
noticeRoutes.post(
  '/:id/anexos',
  requireRole(['ADMIN']),
  validateParam(noticeIdParamSchema),
  NoticeController.uploadAttachment
);

// DELETE /api/avisos/:id/anexos/:anexoId - Remoção de anexo individual do aviso (apenas ADMIN)
noticeRoutes.delete(
  '/:id/anexos/:anexoId',
  requireRole(['ADMIN']),
  validateParam(noticeAttachmentParamSchema),
  NoticeController.deleteAttachment
);

// GET /api/avisos/:id/anexos/:anexoId/download - Download / visualização segura de anexo (qualquer usuário autenticado)
noticeRoutes.get(
  '/:id/anexos/:anexoId/download',
  validateParam(noticeAttachmentParamSchema),
  validateQuery(attachmentDownloadQuerySchema),
  NoticeController.getAttachmentDownloadUrl
);

// DELETE /api/avisos/:id - Exclusão de aviso (apenas ADMIN)
noticeRoutes.delete(
  '/:id',
  requireRole(['ADMIN']),
  validateParam(noticeIdParamSchema),
  NoticeController.delete
);

export { noticeRoutes };
