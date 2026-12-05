/* eslint-disable no-restricted-globals */
/**
 * Script de Web Push importado pelo Service Worker gerado pelo vite-plugin-pwa (Workbox).
 * Trata eventos `push` (WebPushPayloadDTO) e `notificationclick` com proteção anti-open-redirect.
 */

const DEFAULT_NOTIFICATION_TITLE = 'Prumo - Plataforma Escolar';
const DEFAULT_NOTIFICATION_URL = '/app/dashboard';

function hasControlCharacters(value) {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 31 || code === 127) {
      return true;
    }
  }
  return false;
}

/**
 * Valida que o destino da notificação é uma rota interna segura (anti-open-redirect).
 * Aceita exclusivamente caminhos relativos começando com '/' e nunca '//' ou URLs externas.
 *
 * @param {unknown} rawUrl
 * @returns {string}
 */
function sanitizeInternalNotificationUrl(rawUrl) {
  if (typeof rawUrl !== 'string') {
    return DEFAULT_NOTIFICATION_URL;
  }

  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return DEFAULT_NOTIFICATION_URL;
  }

  if (trimmed.includes('\\') || hasControlCharacters(trimmed)) {
    return DEFAULT_NOTIFICATION_URL;
  }

  try {
    const parsed = new URL(trimmed, self.location.origin);
    if (parsed.origin !== self.location.origin) {
      return DEFAULT_NOTIFICATION_URL;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return DEFAULT_NOTIFICATION_URL;
  }
}

self.addEventListener('push', (event) => {
  let title = DEFAULT_NOTIFICATION_TITLE;
  let body = 'Você recebeu uma nova atualização no Prumo.';
  let url = DEFAULT_NOTIFICATION_URL;
  let tag = 'prumo-notification';
  let type = 'AVISO_GERAL';

  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === 'object') {
        if (typeof parsed.title === 'string' && parsed.title.trim()) {
          title = parsed.title.trim();
        }
        if (typeof parsed.body === 'string' && parsed.body.trim()) {
          body = parsed.body.trim();
        }
        if (typeof parsed.tag === 'string' && parsed.tag.trim()) {
          tag = parsed.tag.trim();
        }
        if (typeof parsed.type === 'string' && parsed.type.trim()) {
          type = parsed.type.trim();
        }
        url = sanitizeInternalNotificationUrl(parsed.url);
      }
    } catch {
      try {
        const textFallback = event.data.text();
        if (typeof textFallback === 'string' && textFallback.trim()) {
          body = textFallback.trim();
        }
      } catch {
        // Mantém fallback padrão
      }
    }
  }

  const options = {
    body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-64x64.png',
    tag,
    renotify: true,
    data: {
      url,
      type,
    },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const rawTargetUrl = event.notification && event.notification.data ? event.notification.data.url : null;
  const targetUrl = sanitizeInternalNotificationUrl(rawTargetUrl);
  const fullTargetUrl = new URL(targetUrl, self.location.origin).href;

  event.waitUntil(
    self.clients
      .matchAll({
        type: 'window',
        includeUncontrolled: true,
      })
      .then(async (clientList) => {
        for (const client of clientList) {
          if (!client || typeof client.url !== 'string') continue;

          try {
            const clientOrigin = new URL(client.url).origin;
            if (clientOrigin === self.location.origin) {
              if ('navigate' in client && typeof client.navigate === 'function') {
                await client.navigate(fullTargetUrl);
              }
              if ('focus' in client && typeof client.focus === 'function') {
                return client.focus();
              }
              return undefined;
            }
          } catch {
            // Continua procurando outro cliente válido
          }
        }

        if (self.clients.openWindow) {
          return self.clients.openWindow(fullTargetUrl);
        }
        return undefined;
      })
  );
});
