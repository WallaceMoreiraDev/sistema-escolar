/**
 * Cache seguro na Cache API para imagens de anexos já visualizadas online.
 *
 * - Chaveado exclusivamente por um caminho sintético baseado em `anexo.id`
 *   (`https://prumo.offline.local/anexo/${anexoId}`), nunca pela signed URL com token temporário.
 * - Limite FIFO máximo de 25 imagens para controlar o uso de armazenamento em celulares.
 * - Limpado completamente no logout via `clearOfflineImageCache()`.
 */

export const OFFLINE_IMAGE_CACHE_NAME = 'prumo-attachment-images-v1';
const MAX_CACHED_IMAGES = 25;

function buildSyntheticCacheKey(anexoId: string): string {
  return `https://prumo.offline.local/anexo/${encodeURIComponent(anexoId)}`;
}

function isCacheStorageAvailable(): boolean {
  return typeof window !== 'undefined' && 'caches' in window && typeof window.caches?.open === 'function';
}

/**
 * Salva em background uma cópia da imagem já carregada no Cache Storage isolado,
 * respeitando o teto FIFO de 25 imagens.
 *
 * @param anexoId Identificador único do anexo no banco de dados.
 * @param sourceUrl URL assinada da imagem recém-carregada.
 */
export async function cacheAttachmentImageFromUrl(
  anexoId: string,
  sourceUrl: string
): Promise<void> {
  if (!anexoId || !sourceUrl || !isCacheStorageAvailable()) return;

  try {
    const cache = await window.caches.open(OFFLINE_IMAGE_CACHE_NAME);
    const cacheKey = buildSyntheticCacheKey(anexoId);

    // Se já está em cache, evita re-fetch desnecessário
    const existing = await cache.match(cacheKey);
    if (existing) return;

    const response = await fetch(sourceUrl, { mode: 'cors' });
    if (!response.ok) return;

    const blob = await response.blob();
    if (!blob.type.startsWith('image/')) return;

    // Aplica política FIFO: mantém no máximo MAX_CACHED_IMAGES entradas
    const existingKeys = await cache.keys();
    if (existingKeys.length >= MAX_CACHED_IMAGES) {
      const overflowCount = existingKeys.length - MAX_CACHED_IMAGES + 1;
      for (let i = 0; i < overflowCount; i++) {
        await cache.delete(existingKeys[i]);
      }
    }

    const syntheticResponse = new Response(blob, {
      status: 200,
      headers: {
        'Content-Type': blob.type,
        'X-Prumo-Cached-At': String(Date.now()),
      },
    });

    await cache.put(cacheKey, syntheticResponse);
  } catch {
    // Falha silenciosa em modo privado, quota cheia ou bloqueio de rede
  }
}

/**
 * Recupera o `Blob` de uma imagem de anexo previamente visualizada online.
 *
 * @param anexoId Identificador único do anexo.
 * @returns O `Blob` da imagem ou `null` caso não esteja em cache.
 */
export async function getCachedAttachmentImageBlob(anexoId: string): Promise<Blob | null> {
  if (!anexoId || !isCacheStorageAvailable()) return null;

  try {
    const cache = await window.caches.open(OFFLINE_IMAGE_CACHE_NAME);
    const match = await cache.match(buildSyntheticCacheKey(anexoId));
    if (!match) return null;

    const blob = await match.blob();
    return blob.size > 0 ? blob : null;
  } catch {
    return null;
  }
}

/**
 * Remove integralmente o cache offline de imagens de anexos (obrigatório no logout por LGPD).
 */
export async function clearOfflineImageCache(): Promise<void> {
  if (!isCacheStorageAvailable()) return;

  try {
    await window.caches.delete(OFFLINE_IMAGE_CACHE_NAME);
  } catch {
    // Ignora erros em ambientes com Cache API restrita
  }
}
