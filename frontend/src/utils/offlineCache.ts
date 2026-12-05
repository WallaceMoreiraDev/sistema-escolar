import type { QueryClient, QueryKey } from '@tanstack/react-query';
import { clearOfflineImageCache } from './offlineImageCache';

/**
 * Utilitário zero-dependência de persistência offline via IndexedDB nativo.
 *
 * Regras de Segurança & LGPD:
 * - Snapshots escopados estritamente pelo `userId` autenticado (`cache:<userId>`).
 * - Allowlist explícita de queryKeys seguras para leitura offline (`me`, `class-events`,
 *   `class-event`, `notices`, `notice`, `useful-links`).
 * - Jamais persiste tokens JWT, URLs assinadas temporárias, configurações sensíveis ou rotas admin.
 * - TTL máximo de 7 dias com descarte automático na hidratação.
 * - `clearOfflineCache()` apaga totalmente o IndexedDB e o Cache Storage de imagens no logout.
 */

const DB_NAME = 'prumo-offline-db';
const DB_VERSION = 1;
const STORE_NAME = 'query-cache';
const OFFLINE_CACHE_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 dias
const MAX_PERSISTED_ENTRIES = 80;

const ALLOWED_OFFLINE_QUERY_ROOTS = new Set<string>([
  'me',
  'class-events',
  'class-event',
  'notices',
  'notice',
  'useful-links',
]);

interface PersistedQueryEntry {
  queryKey: QueryKey;
  data: unknown;
  dataUpdatedAt: number;
}

interface OfflineSnapshotRecord {
  userId: string;
  savedAt: number;
  entries: PersistedQueryEntry[];
}

function buildUserCacheKey(userId: string): string {
  return `cache:${userId}`;
}

function isIndexedDBAvailable(): boolean {
  return typeof window !== 'undefined' && 'indexedDB' in window && Boolean(window.indexedDB);
}

/**
 * Verifica se a queryKey pertence estritamente à allowlist segura para persistência offline.
 */
export function isPersistableOfflineQueryKey(queryKey: QueryKey): boolean {
  if (!Array.isArray(queryKey) || queryKey.length === 0) {
    return false;
  }
  const root = queryKey[0];
  return typeof root === 'string' && ALLOWED_OFFLINE_QUERY_ROOTS.has(root);
}

function isValidSnapshotRecord(value: unknown): value is OfflineSnapshotRecord {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.userId === 'string' &&
    typeof record.savedAt === 'number' &&
    Number.isFinite(record.savedAt) &&
    Array.isArray(record.entries)
  );
}

function openOfflineDb(): Promise<IDBDatabase | null> {
  if (!isIndexedDBAvailable()) {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readRecord(key: string): Promise<OfflineSnapshotRecord | null> {
  const db = await openOfflineDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);

      req.onsuccess = () => {
        const result: unknown = req.result;
        db.close();
        resolve(isValidSnapshotRecord(result) ? result : null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

async function writeRecord(key: string, record: OfflineSnapshotRecord): Promise<void> {
  const db = await openOfflineDb();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(record, key);

      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
      tx.onabort = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

async function deleteRecord(key: string): Promise<void> {
  const db = await openOfflineDb();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(key);

      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

/**
 * Persiste no IndexedDB um snapshot das queries seguras da allowlist presentes no `QueryClient`,
 * escopado pelo `userId` autenticado.
 *
 * @param userId ID do usuário autenticado.
 * @param queryClient Instância global do TanStack QueryClient.
 */
export async function saveOfflineSnapshot(
  userId: string,
  queryClient: QueryClient
): Promise<void> {
  if (!userId || !isIndexedDBAvailable()) return;

  const queries = queryClient.getQueryCache().getAll();
  const entries: PersistedQueryEntry[] = [];

  for (const query of queries) {
    if (!isPersistableOfflineQueryKey(query.queryKey)) continue;
    if (query.state.status !== 'success' || query.state.data === undefined) continue;

    entries.push({
      queryKey: query.queryKey,
      data: query.state.data,
      dataUpdatedAt: query.state.dataUpdatedAt || Date.now(),
    });
  }

  if (entries.length === 0) return;

  // Ordena pelos mais recentes e limita a quantidade de entradas salvas
  entries.sort((a, b) => b.dataUpdatedAt - a.dataUpdatedAt);
  const trimmedEntries = entries.slice(0, MAX_PERSISTED_ENTRIES);

  const snapshot: OfflineSnapshotRecord = {
    userId,
    savedAt: Date.now(),
    entries: trimmedEntries,
  };

  await writeRecord(buildUserCacheKey(userId), snapshot);
}

/**
 * Hidrata o `QueryClient` com o snapshot offline válido (TTL <= 7 dias) do usuário especificado,
 * sem sobrescrever dados mais novos que já estejam em memória.
 *
 * @param userId ID do usuário autenticado.
 * @param queryClient Instância global do TanStack QueryClient.
 * @returns Timestamp (`savedAt`) da última sincronização válida, ou `null` se expirado/inexistente.
 */
export async function hydrateOfflineSnapshot(
  userId: string,
  queryClient: QueryClient
): Promise<number | null> {
  if (!userId || !isIndexedDBAvailable()) return null;

  const cacheKey = buildUserCacheKey(userId);
  const snapshot = await readRecord(cacheKey);
  if (!snapshot) return null;

  const isExpired = Date.now() - snapshot.savedAt > OFFLINE_CACHE_TTL_MS;
  if (isExpired || snapshot.userId !== userId) {
    await deleteRecord(cacheKey);
    return null;
  }

  for (const entry of snapshot.entries) {
    if (
      !entry ||
      !isPersistableOfflineQueryKey(entry.queryKey) ||
      entry.data === undefined
    ) {
      continue;
    }

    const existingState = queryClient.getQueryState(entry.queryKey);
    if (existingState && existingState.data !== undefined && existingState.dataUpdatedAt >= entry.dataUpdatedAt) {
      continue;
    }

    queryClient.setQueryData(entry.queryKey, entry.data, {
      updatedAt: entry.dataUpdatedAt,
    });
  }

  return snapshot.savedAt;
}

/**
 * Retorna o timestamp (epoch ms) do último snapshot salvo no IndexedDB para o usuário,
 * ou `null` caso não exista ou tenha expirado (> 7 dias).
 *
 * @param userId ID do usuário autenticado.
 */
export async function getLastOfflineSyncTimestamp(userId?: string | null): Promise<number | null> {
  if (!userId || !isIndexedDBAvailable()) return null;

  const cacheKey = buildUserCacheKey(userId);
  const snapshot = await readRecord(cacheKey);
  if (!snapshot) return null;

  if (Date.now() - snapshot.savedAt > OFFLINE_CACHE_TTL_MS || snapshot.userId !== userId) {
    await deleteRecord(cacheKey);
    return null;
  }

  return snapshot.savedAt;
}

/**
 * Limpa integralmente todos os dados offline persistidos (IndexedDB + Cache Storage de imagens).
 * Deve ser invocado obrigatoriamente durante o `signOut()` para conformidade com a LGPD.
 */
export async function clearOfflineCache(): Promise<void> {
  const clearIndexedDbPromise = (async () => {
    const db = await openOfflineDb();
    if (!db) return;

    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          resolve();
        };
        tx.onabort = () => {
          db.close();
          resolve();
        };
      } catch {
        db.close();
        resolve();
      }
    });
  })();

  await Promise.all([clearIndexedDbPromise, clearOfflineImageCache()]);
}
