import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  ApiResponse,
  PushConfigStatusDTO,
  PushPlatform,
  TestPushResultDTO,
  UpdateNotificationPreferencesPayload,
} from '@shared/types';
import { useAuth } from '@/features/auth/contexts/AuthContext';
import { usePWAInstall, type PWAPlatform } from '@/hooks/usePWAInstall';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { ApiError } from '@/utils/apiError';
import { getErrorMessage } from '@/utils/errorMessages';
import { notificationApi } from '../api/notificationApi';

export type PushDeviceStatus =
  | 'in-app-browser'
  | 'ios-needs-pwa'
  | 'unsupported'
  | 'not-configured'
  | 'denied'
  | 'active'
  | 'ready';

interface PushDeviceState {
  permission: NotificationPermission | 'unsupported';
  hasLocalSubscription: boolean;
  localEndpoint: string | null;
  localApplicationServerKey: string | null;
  isCheckingDevice: boolean;
}

const PUSH_BANNER_DISMISS_KEY = 'prumo_push_banner_dismissed_until';
const PUSH_BANNER_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000; // 7 dias
const SW_READY_TIMEOUT_MS = 3500;

/**
 * Converte a chave pública VAPID em base64url para `Uint8Array<ArrayBuffer>`
 * aceito pelo `PushManager.subscribe({ applicationServerKey })`.
 */
function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

/**
 * Normaliza uma string base64 / base64url removendo padding e padronizando separadores
 * para comparação confiável entre a chave VAPID local e a chave atual do servidor.
 */
function normalizeBase64Url(value: string): string {
  return value.trim().replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Converte `ArrayBuffer` das chaves `p256dh` / `auth` / `applicationServerKey` para base64url.
 */
function arrayBufferToBase64Url(buffer: ArrayBuffer | null): string {
  if (!buffer) return '';
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Extrai a `applicationServerKey` (chave pública VAPID) de uma `PushSubscription` em base64url.
 */
function extractSubscriptionVapidKey(
  subscription: PushSubscription | null | undefined
): string | null {
  const rawKey = subscription?.options?.applicationServerKey ?? null;
  if (!rawKey) return null;
  const encoded = arrayBufferToBase64Url(rawKey);
  return encoded || null;
}

function mapPlatformToPushPlatform(platform: PWAPlatform): PushPlatform {
  if (platform === 'ios' || platform === 'android' || platform === 'desktop') {
    return platform;
  }
  return 'web';
}

function isPushApiSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'Notification' in window &&
    'serviceWorker' in navigator &&
    'PushManager' in window
  );
}

function readNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return window.Notification.permission;
}

function readPushBannerDismissed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.localStorage.getItem(PUSH_BANNER_DISMISS_KEY);
    if (!raw) return false;
    const until = Number(raw);
    if (!Number.isFinite(until) || Date.now() > until) {
      window.localStorage.removeItem(PUSH_BANNER_DISMISS_KEY);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Obtém o registro ativo do Service Worker aguardando `navigator.serviceWorker.ready`
 * com timeout defensivo caso o navegador ainda esteja ativando o SW após reabertura.
 */
async function getServiceWorkerRegistrationSafely(): Promise<
  ServiceWorkerRegistration | undefined
> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return undefined;
  }

  const existing = await navigator.serviceWorker.getRegistration();
  if (existing) {
    return existing;
  }

  let timeoutId: number | undefined;
  try {
    return await Promise.race<ServiceWorkerRegistration | undefined>([
      navigator.serviceWorker.ready,
      new Promise<undefined>((resolve) => {
        timeoutId = window.setTimeout(() => resolve(undefined), SW_READY_TIMEOUT_MS);
      }),
    ]);
  } finally {
    if (timeoutId !== undefined) {
      window.clearTimeout(timeoutId);
    }
  }
}

// === STORE COMPARTILHADO DO ESTADO LOCAL DE PUSH (SINCRONIA ENTRE TODAS AS INSTÂNCIAS) ===
let sharedDeviceState: PushDeviceState = {
  permission: readNotificationPermission(),
  hasLocalSubscription: false,
  localEndpoint: null,
  localApplicationServerKey: null,
  isCheckingDevice: true,
};

const deviceStateListeners = new Set<() => void>();
let activeInspectionPromise: Promise<void> | null = null;
let areGlobalDeviceListenersBound = false;

function subscribeDeviceState(listener: () => void): () => void {
  deviceStateListeners.add(listener);
  return () => {
    deviceStateListeners.delete(listener);
  };
}

function getDeviceStateSnapshot(): PushDeviceState {
  return sharedDeviceState;
}

function setSharedDeviceState(patch: Partial<PushDeviceState>): void {
  sharedDeviceState = { ...sharedDeviceState, ...patch };
  deviceStateListeners.forEach((listener) => listener());
}

/**
 * Inspeciona o estado local da assinatura Web Push (Service Worker + PushManager + Notification.permission)
 * e sincroniza todas as instâncias montadas do hook `usePushNotifications`.
 */
function inspectSharedDeviceState(): Promise<void> {
  if (activeInspectionPromise) {
    return activeInspectionPromise;
  }

  activeInspectionPromise = (async () => {
    if (!isPushApiSupported()) {
      setSharedDeviceState({
        permission: 'unsupported',
        hasLocalSubscription: false,
        localEndpoint: null,
        localApplicationServerKey: null,
        isCheckingDevice: false,
      });
      return;
    }

    try {
      const registration = await getServiceWorkerRegistrationSafely();
      const subscription = await registration?.pushManager?.getSubscription();

      setSharedDeviceState({
        permission: window.Notification.permission,
        hasLocalSubscription: Boolean(subscription),
        localEndpoint: subscription?.endpoint ?? null,
        localApplicationServerKey: extractSubscriptionVapidKey(subscription),
        isCheckingDevice: false,
      });
    } catch {
      setSharedDeviceState({
        permission: readNotificationPermission(),
        hasLocalSubscription: false,
        localEndpoint: null,
        localApplicationServerKey: null,
        isCheckingDevice: false,
      });
    } finally {
      activeInspectionPromise = null;
    }
  })();

  return activeInspectionPromise;
}

/**
 * Registra listeners globais únicos para revalidar o estado de Push quando o
 * Service Worker assumir o controle ou quando a aba voltar a ficar visível.
 */
function ensureGlobalDeviceListeners(): void {
  if (typeof window === 'undefined' || areGlobalDeviceListenersBound) {
    return;
  }
  areGlobalDeviceListenersBound = true;

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      void inspectSharedDeviceState();
    });
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        void inspectSharedDeviceState();
      }
    });
  }
}

/**
 * Hook principal da feature de Notificações Web Push.
 * Compartilha o estado local do dispositivo entre todas as instâncias montadas
 * (`AppLayout`, `ProfileModal`, `RetentionSmartBanner` e `WhatsNewModal`) e orquestra
 * inscrição via VAPID, desativação, preferências granulares e disparo de teste.
 */
export function usePushNotifications() {
  const { session, user } = useAuth();
  const token = session?.access_token;
  const userId = user?.id ?? session?.user?.id ?? null;
  const isOnline = useOnlineStatus();
  const { platform, isInstalled, isInAppBrowser } = usePWAInstall();
  const queryClient = useQueryClient();

  const deviceState = useSyncExternalStore(
    subscribeDeviceState,
    getDeviceStateSnapshot,
    getDeviceStateSnapshot
  );

  const [isToggling, setIsToggling] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isPushBannerDismissed, setIsPushBannerDismissed] = useState<boolean>(
    readPushBannerDismissed
  );

  const configQuery = useQuery({
    queryKey: ['notification-config', userId],
    queryFn: async () => {
      if (!token) {
        throw new ApiError('UNAUTHORIZED', 401, undefined, 'Usuário não autenticado.');
      }
      return notificationApi.getConfig(token);
    },
    enabled: Boolean(token && userId && isOnline),
    staleTime: 1000 * 60 * 5,
    retry: false,
  });

  // Inicializa listeners globais e inspeciona a assinatura local do dispositivo
  useEffect(() => {
    ensureGlobalDeviceListeners();
    void inspectSharedDeviceState();
  }, [userId]);

  const config = configQuery.data?.data ?? null;

  // Detecta assinatura local dessincronizada (removida/expirada no banco ou chave VAPID rotacionada)
  const expectedServerVapidKey = config?.vapidPublicKey
    ? normalizeBase64Url(config.vapidPublicKey)
    : null;
  const hasVapidKeyMismatch = Boolean(
    deviceState.hasLocalSubscription &&
      expectedServerVapidKey &&
      deviceState.localApplicationServerKey &&
      normalizeBase64Url(deviceState.localApplicationServerKey) !== expectedServerVapidKey
  );
  const isDesyncedWithServer = Boolean(
    deviceState.hasLocalSubscription && config && config.activeDevicesCount === 0
  );
  const isLocalSubscriptionSynced =
    deviceState.hasLocalSubscription && !hasVapidKeyMismatch && !isDesyncedWithServer;

  // Calcula o estado consolidado do dispositivo
  let status: PushDeviceStatus = 'ready';
  if (isInAppBrowser) {
    status = 'in-app-browser';
  } else if (platform === 'ios' && !isInstalled) {
    status = 'ios-needs-pwa';
  } else if (!isPushApiSupported()) {
    status = 'unsupported';
  } else if (config && (!config.configured || !config.vapidPublicKey)) {
    status = 'not-configured';
  } else if (deviceState.permission === 'denied') {
    status = 'denied';
  } else if (deviceState.permission === 'granted' && isLocalSubscriptionSynced) {
    status = 'active';
  } else {
    status = 'ready';
  }

  const enablePush = useCallback(async (): Promise<boolean> => {
    setActionError(null);

    if (!isOnline) {
      setActionError('Conecte-se à internet para ativar as notificações neste aparelho.');
      return false;
    }

    if (!token) {
      setActionError('Sua sessão expirou. Entre novamente para ativar as notificações.');
      return false;
    }

    if (!isPushApiSupported()) {
      setActionError('Este navegador não oferece suporte a notificações push.');
      return false;
    }

    const vapidPublicKey = config?.vapidPublicKey;
    if (!config?.configured || !vapidPublicKey) {
      setActionError('As notificações push ainda não estão habilitadas no servidor.');
      return false;
    }

    setIsToggling(true);
    try {
      const nextPermission = await window.Notification.requestPermission();
      setSharedDeviceState({ permission: nextPermission });

      if (nextPermission !== 'granted') {
        if (nextPermission === 'denied') {
          setActionError(
            'Permissão bloqueada no navegador. Você pode reativar nas configurações de permissões do site.'
          );
        }
        return false;
      }

      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();
      const normalizedServerKey = normalizeBase64Url(vapidPublicKey);

      // Auto-cura: se a assinatura local existente usar uma chave VAPID antiga, renova automaticamente
      if (subscription) {
        const existingKey = extractSubscriptionVapidKey(subscription);
        if (existingKey && normalizeBase64Url(existingKey) !== normalizedServerKey) {
          await subscription.unsubscribe();
          subscription = null;
        }
      }

      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
        });
      }

      const p256dh = arrayBufferToBase64Url(subscription.getKey('p256dh'));
      const auth = arrayBufferToBase64Url(subscription.getKey('auth'));

      if (!p256dh || !auth) {
        throw new Error('Não foi possível gerar as chaves criptográficas da assinatura push.');
      }

      await notificationApi.registerSubscription(token, {
        endpoint: subscription.endpoint,
        p256dh,
        auth,
        plataforma: mapPlatformToPushPlatform(platform),
        isPwaStandalone: isInstalled,
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 255) : null,
      });

      setSharedDeviceState({
        permission: 'granted',
        hasLocalSubscription: true,
        localEndpoint: subscription.endpoint,
        localApplicationServerKey:
          extractSubscriptionVapidKey(subscription) ?? normalizedServerKey,
        isCheckingDevice: false,
      });

      queryClient.setQueryData<ApiResponse<PushConfigStatusDTO>>(
        ['notification-config', userId],
        (previous) =>
          previous?.data
            ? {
                ...previous,
                data: {
                  ...previous.data,
                  activeDevicesCount: Math.max(1, previous.data.activeDevicesCount),
                },
              }
            : previous
      );
      await queryClient.invalidateQueries({ queryKey: ['notification-config', userId] });
      return true;
    } catch (err) {
      if (err instanceof ApiError) {
        setActionError(getErrorMessage(err.code, err.message));
      } else {
        setActionError('Não foi possível ativar as notificações neste dispositivo. Tente novamente.');
      }
      return false;
    } finally {
      setIsToggling(false);
    }
  }, [isOnline, token, config, platform, isInstalled, queryClient, userId]);

  const disablePush = useCallback(async (): Promise<boolean> => {
    setActionError(null);
    setIsToggling(true);

    try {
      const registration = await getServiceWorkerRegistrationSafely();
      const subscription = await registration?.pushManager?.getSubscription();

      if (subscription) {
        if (token && isOnline) {
          await notificationApi.deleteSubscription(token, { endpoint: subscription.endpoint });
        }
        await subscription.unsubscribe();
      }

      setSharedDeviceState({
        hasLocalSubscription: false,
        localEndpoint: null,
        localApplicationServerKey: null,
        isCheckingDevice: false,
      });
      await queryClient.invalidateQueries({ queryKey: ['notification-config', userId] });
      return true;
    } catch (err) {
      if (err instanceof ApiError) {
        setActionError(getErrorMessage(err.code, err.message));
      } else {
        setActionError('Não foi possível desativar as notificações neste dispositivo.');
      }
      return false;
    } finally {
      setIsToggling(false);
    }
  }, [token, isOnline, queryClient, userId]);

  // Atualização otimista de preferências granulares com rollback em caso de erro
  const updatePreferenceMutation = useMutation({
    mutationFn: async (patch: UpdateNotificationPreferencesPayload) => {
      if (!token) {
        throw new ApiError('UNAUTHORIZED', 401, undefined, 'Usuário não autenticado.');
      }
      return notificationApi.updatePreferences(token, patch);
    },
    onMutate: async (patch) => {
      setActionError(null);
      const queryKey = ['notification-config', userId];
      await queryClient.cancelQueries({ queryKey });

      const previous = queryClient.getQueryData<ApiResponse<PushConfigStatusDTO>>(queryKey);

      if (previous?.data) {
        queryClient.setQueryData<ApiResponse<PushConfigStatusDTO>>(queryKey, {
          ...previous,
          data: {
            ...previous.data,
            preferencias: {
              ...previous.data.preferencias,
              ...patch,
            },
          },
        });
      }

      return { previous };
    },
    onError: (err, _patch, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['notification-config', userId], context.previous);
      }
      if (err instanceof ApiError) {
        setActionError(getErrorMessage(err.code, err.message));
      } else {
        setActionError('Não foi possível salvar sua preferência de notificação.');
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['notification-config', userId] });
    },
  });

  const sendTestMutation = useMutation<ApiResponse<TestPushResultDTO>, unknown, void>({
    mutationFn: async () => {
      if (!token) {
        throw new ApiError('UNAUTHORIZED', 401, undefined, 'Usuário não autenticado.');
      }
      return notificationApi.sendTestPush(
        token,
        deviceState.localEndpoint ? { endpoint: deviceState.localEndpoint } : undefined
      );
    },
    onSuccess: async (res) => {
      if (res.data.sentCount === 0 && res.data.expiredRemovedCount > 0) {
        try {
          const registration = await getServiceWorkerRegistrationSafely();
          const subscription = await registration?.pushManager?.getSubscription();
          if (
            subscription &&
            (!deviceState.localEndpoint || subscription.endpoint === deviceState.localEndpoint)
          ) {
            await subscription.unsubscribe();
          }
        } catch {
          // Ignora erro ao limpar assinatura local expirada
        }
        setSharedDeviceState({
          hasLocalSubscription: false,
          localEndpoint: null,
          localApplicationServerKey: null,
          isCheckingDevice: false,
        });
        await queryClient.invalidateQueries({ queryKey: ['notification-config', userId] });
      }
    },
  });

  const dismissPushBanner = useCallback(() => {
    try {
      window.localStorage.setItem(
        PUSH_BANNER_DISMISS_KEY,
        String(Date.now() + PUSH_BANNER_COOLDOWN_MS)
      );
    } catch {
      // Ignora falhas de localStorage
    }
    setIsPushBannerDismissed(true);
  }, []);

  return {
    status,
    config,
    preferencias: config?.preferencias ?? null,
    activeDevicesCount: config?.activeDevicesCount ?? 0,
    isCheckingDevice: deviceState.isCheckingDevice,
    isConfigLoading: configQuery.isLoading || deviceState.isCheckingDevice,
    isToggling,
    isUpdatingPreference: updatePreferenceMutation.isPending,
    isSendingTest: sendTestMutation.isPending,
    actionError,
    clearActionError: () => setActionError(null),
    enablePush,
    disablePush,
    updatePreference: (patch: UpdateNotificationPreferencesPayload) =>
      updatePreferenceMutation.mutate(patch),
    sendTest: () => sendTestMutation.mutateAsync(),
    isPushBannerDismissed,
    dismissPushBanner,
  };
}
