export const CURRENT_WHATS_NEW_VERSION = '2.0.0';
const WHATS_NEW_STORAGE_KEY = 'prumo_whats_new_seen_version';

/**
 * Verifica se o usuário já visualizou ou dispensou o modal de novidades da versão atual.
 */
export function hasSeenCurrentWhatsNew(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(WHATS_NEW_STORAGE_KEY) === CURRENT_WHATS_NEW_VERSION;
  } catch {
    return false;
  }
}

/**
 * Persiste no `localStorage` que a versão atual das novidades já foi vista,
 * evitando exibições repetidas no próximo acesso.
 */
export function markCurrentWhatsNewAsSeen(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(WHATS_NEW_STORAGE_KEY, CURRENT_WHATS_NEW_VERSION);
  } catch {
    // Ignora falhas de escrita em navegadores com storage restrito
  }
}
