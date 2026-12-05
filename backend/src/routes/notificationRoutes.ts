import { Hono } from 'hono';
import { NotificationController } from '../controllers/notificationController';
import { authMiddleware, Variables } from '../middlewares/authMiddleware';
import { validateBody } from '../middlewares/validationMiddleware';
import {
  deletePushSubscriptionSchema,
  registerPushSubscriptionSchema,
  testPushSchema,
  updateNotificationPreferencesSchema,
} from '@shared/schemas/notificationSchema';

const notificationRoutes = new Hono<{ Variables: Variables }>();

// Todas as rotas de notificações exigem autenticação prévia (RLS garante isolamento por usuário)
notificationRoutes.use('*', authMiddleware);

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
