import React from 'react';

const CHUNK_RELOAD_STORAGE_KEY = 'prumo_chunk_reload_at';
const CHUNK_RELOAD_COOLDOWN_MS = 15_000;

const CHUNK_ERROR_PATTERNS = [
  'chunkloaderror',
  'failed to fetch dynamically imported module',
  'importing a module script failed',
  'error loading dynamically imported module',
];

/**
 * Verifica se um erro lançado durante navegação ou importação dinâmica
 * corresponde a falha de chunk/asset desatualizado após um novo deploy.
 */
export function isChunkLoadError(error: unknown): boolean {
  if (!error) return false;

  let text = '';
  if (error instanceof Error) {
    text = `${error.name} ${error.message}`;
  } else if (typeof error === 'object') {
    const record = error as Record<string, unknown>;
    const name = typeof record.name === 'string' ? record.name : '';
    const message = typeof record.message === 'string' ? record.message : '';
    text = `${name} ${message}`;
  } else if (typeof error === 'string') {
    text = error;
  }

  const normalized = text.toLowerCase();
  return CHUNK_ERROR_PATTERNS.some((pattern) => normalized.includes(pattern));
}

/**
 * Recarrega a aplicação uma única vez dentro de uma janela de 15 segundos
 * para buscar os novos hashes de assets após um deploy, evitando loops infinitos.
 */
export function reloadOnceForChunkError(): boolean {
  if (typeof window === 'undefined') return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;

  try {
    const rawLastReload = window.sessionStorage.getItem(CHUNK_RELOAD_STORAGE_KEY);
    const lastReloadAt = rawLastReload ? Number(rawLastReload) : 0;
    const now = Date.now();

    if (Number.isFinite(lastReloadAt) && now - lastReloadAt < CHUNK_RELOAD_COOLDOWN_MS) {
      return false;
    }

    window.sessionStorage.setItem(CHUNK_RELOAD_STORAGE_KEY, String(now));
  } catch {
    // Se sessionStorage estiver indisponível, ainda permite o reload único
  }

  window.location.reload();
  return true;
}

/**
 * Wrapper para `React.lazy` que detecta falha de chunk pós-deploy e tenta
 * recarregar o aplicativo de forma transparente antes de acionar o ErrorBoundary.
 */
export function lazyWithRetry<T extends React.ComponentType<Record<string, never>>>(
  factory: () => Promise<{ default: T }>
): React.LazyExoticComponent<T> {
  return React.lazy(() =>
    factory().catch((error: unknown) => {
      if (isChunkLoadError(error) && reloadOnceForChunkError()) {
        return new Promise<{ default: T }>(() => {});
      }
      throw error;
    })
  );
}
