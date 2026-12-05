import { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth/contexts/AuthContext';
import { RouteLoadingSkeleton } from '@/components/ui/RouteLoadingSkeleton';

const OAUTH_CALLBACK_TIMEOUT_MS = 5000;

/**
 * Verifica se a URL atual contém parâmetros de retorno do fluxo OAuth do Supabase
 * (Implicit Grant no hash ou PKCE na query string), incluindo eventuais erros de retorno.
 */
function hasOAuthCallbackParams(search: string, hash: string): boolean {
  const searchParams = new URLSearchParams(search);
  if (searchParams.has('code') || searchParams.has('error')) {
    return true;
  }

  const normalizedHash = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!normalizedHash) {
    return false;
  }

  const hashParams = new URLSearchParams(normalizedHash);
  return (
    hashParams.has('access_token') ||
    hashParams.has('refresh_token') ||
    hashParams.has('error')
  );
}

/**
 * Componente de redirecionamento seguro para a rota raiz (`/`).
 * Evita a condição de corrida em builds de produção onde `<Navigate replace />`
 * apagaria `#access_token=` ou `?code=` da URL antes do `supabase.auth` processar o retorno OAuth.
 */
export function RootRedirect() {
  const { session, isLoading } = useAuth();
  const location = useLocation();
  const [hasTimedOut, setHasTimedOut] = useState(false);

  // Avalia tanto o router quanto window.location para cobrir URLs alteradas externamente pelo Supabase
  const liveSearch = typeof window !== 'undefined' ? window.location.search : location.search;
  const liveHash = typeof window !== 'undefined' ? window.location.hash : location.hash;
  const hasOAuthParams =
    hasOAuthCallbackParams(location.search, location.hash) ||
    hasOAuthCallbackParams(liveSearch, liveHash);

  const isWaitingOAuthResolution = !session && hasOAuthParams && !hasTimedOut;

  // Timeout defensivo (5s) para impedir travamento caso o token/código OAuth seja inválido ou expirado
  useEffect(() => {
    if (!isWaitingOAuthResolution) {
      return;
    }

    const timerId = window.setTimeout(() => {
      setHasTimedOut(true);
    }, OAUTH_CALLBACK_TIMEOUT_MS);

    return () => window.clearTimeout(timerId);
  }, [isWaitingOAuthResolution]);

  // Aguarda a inicialização do AuthContext ou o processamento do callback OAuth sem modificar a URL
  if (isLoading || isWaitingOAuthResolution) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-8">
        <RouteLoadingSkeleton />
      </div>
    );
  }

  if (session) {
    return <Navigate to="/app/dashboard" replace />;
  }

  return <Navigate to="/login" replace />;
}
