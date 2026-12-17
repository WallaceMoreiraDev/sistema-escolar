import { ApiError } from '@/utils/apiError';
import { getErrorMessage } from '@/utils/errorMessages';

/**
 * Converte erros de API ou rede do módulo do Grêmio em mensagens amigáveis em pt-BR.
 */
export function resolveGremioFriendlyError(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    if (err.code === 'CONTENT_POLICY_VIOLATION' && err.message) {
      return err.message;
    }
    return getErrorMessage(err.code, err.message || fallback);
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}
