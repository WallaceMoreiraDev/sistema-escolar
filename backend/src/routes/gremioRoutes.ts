import { Hono } from 'hono';
import { authMiddleware, Variables } from '../middlewares/authMiddleware';
import {
  validateBody,
  validateParam,
  validateQuery,
} from '../middlewares/validationMiddleware';
import { GremioController } from '../controllers/gremioController';
import {
  addGremioMemberSchema,
  createGremioNoticeSchema,
  createGremioRoleSchema,
  gremioEntityIdParamSchema,
  searchGremioUsersQuerySchema,
  updateGremioMemberSchema,
  updateGremioProfileSchema,
  updateGremioRoleSchema,
} from '@shared/schemas/gremioSchema';

const gremioRoutes = new Hono<{ Variables: Variables }>();

gremioRoutes.use('*', authMiddleware);

gremioRoutes.get('/', GremioController.getProfile);

gremioRoutes.put(
  '/perfil',
  validateBody(updateGremioProfileSchema),
  GremioController.updateProfile
);

gremioRoutes.post('/logo', GremioController.uploadLogo);
gremioRoutes.delete('/logo', GremioController.removeLogo);

gremioRoutes.post('/capa', GremioController.uploadCover);
gremioRoutes.delete('/capa', GremioController.removeCover);

gremioRoutes.post(
  '/cargos',
  validateBody(createGremioRoleSchema),
  GremioController.createRole
);

gremioRoutes.put(
  '/cargos/:id',
  validateParam(gremioEntityIdParamSchema),
  validateBody(updateGremioRoleSchema),
  GremioController.updateRole
);

gremioRoutes.delete(
  '/cargos/:id',
  validateParam(gremioEntityIdParamSchema),
  GremioController.deleteRole
);

gremioRoutes.get(
  '/usuarios/buscar',
  validateQuery(searchGremioUsersQuerySchema),
  GremioController.searchUsers
);

gremioRoutes.post(
  '/membros',
  validateBody(addGremioMemberSchema),
  GremioController.addMember
);

gremioRoutes.patch(
  '/membros/:id',
  validateParam(gremioEntityIdParamSchema),
  validateBody(updateGremioMemberSchema),
  GremioController.updateMember
);

gremioRoutes.delete(
  '/membros/:id',
  validateParam(gremioEntityIdParamSchema),
  GremioController.removeMember
);

gremioRoutes.post(
  '/avisos',
  validateBody(createGremioNoticeSchema),
  GremioController.createNotice
);

gremioRoutes.delete(
  '/avisos/:id',
  validateParam(gremioEntityIdParamSchema),
  GremioController.deleteNotice
);

export { gremioRoutes };
