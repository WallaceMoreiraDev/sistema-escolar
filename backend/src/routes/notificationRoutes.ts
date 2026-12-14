import { Hono } from 'hono';
import { NotificationController } from '../controllers/notificationController';
import { authMiddleware, Variables } from '../middlewares/authMiddleware';
import { validateBody, validateParam, validateQuery } from '../middlewares/validationMiddleware';
import {
  deletePushSubscriptionSchema,
  listInboxNotificationsQuerySchema,
  notificationIdParamSchema,
  registerPushSubscriptionSchema,
  testPushSchema,
  updateNotificationPreferencesSchema,
} from '@shared/schemas/notificationSchema';

const notificationRoutes = new Hono<{ Variables: Variables }>();

// Todas as rotas de notificações exigem autenticação prévia (RLS garante isolamento por usuário)
notificationRoutes.use('*', authMiddleware);

// GET /api/notificacoes - Histórico paginado de notificações in-app do usuário
notificationRoutes.get(
  '/',
  validateQuery(listInboxNotificationsQuerySchema),
  NotificationController.listInbox
);

// PATCH /api/notificacoes/ler-todas - Marca todas as notificações do usuário como lidas
notificationRoutes.patch('/ler-todas', NotificationController.markAllAsRead);

// PATCH /api/notificacoes/:id/lida - Marca uma notificação específica como lida
notificationRoutes.patch(
  '/:id/lida',
  validateParam(notificationIdParamSchema),
  NotificationController.markAsRead
);

// GET /api/notificacoes/config - Status VAPID, contagem de dispositivos ativos e preferências
notificationRoutes.get('/config', NotificationController.getConfig);

// POST /api/notificacoes/subscriptions - Registra ou atualiza assinatura Web Push do dispositivo
notificationRoutes.post(
  '/subscriptions',
  validateBody(registerPushSubscriptionSchema),
  NotificationController.registerSubscription
);

// DELETE /api/notificacoes/subscriptions - Remove assinatura Web Push do dispositivo
notificationRoutes.delete(
  '/subscriptions',
  validateBody(deletePushSubscriptionSchema),
  NotificationController.deleteSubscription
);

// PATCH /api/notificacoes/preferencias - Atualiza preferências granulares de notificação
notificationRoutes.patch(
  '/preferencias',
  validateBody(updateNotificationPreferencesSchema),
  NotificationController.updatePreferences
);

// POST /api/notificacoes/teste - Envia notificação de teste apenas para dispositivos do próprio usuário
notificationRoutes.post(
  '/teste',
  validateBody(testPushSchema),
  NotificationController.sendTest
);

export { notificationRoutes };
