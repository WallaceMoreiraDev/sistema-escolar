import { useEffect } from 'react';
import { useNavigate, useRouteError } from 'react-router-dom';
import { AlertTriangle, Home, RefreshCw } from 'lucide-react';
import { isChunkLoadError, reloadOnceForChunkError } from '@/utils/chunkRecovery';

/**
 * ErrorBoundary amigável para rotas do React Router.
 * Em erros de chunk desatualizado pós-deploy, tenta recarregar automaticamente uma vez;
 * em último caso, apresenta uma tela amigável no padrão visual do Prumo.
 */
export function RouteErrorBoundary() {
  const error = useRouteError();
  const navigate = useNavigate();
  const isChunkError = isChunkLoadError(error);

  useEffect(() => {
    if (isChunkError) {
      reloadOnceForChunkError();
    }
  }, [isChunkError]);

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-slate-50 dark:bg-slate-950">
      <div className="glass-card w-full max-w-md p-6 sm:p-8 rounded-2xl flex flex-col items-center text-center animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-4 ring-8 ring-primary/5">
          <AlertTriangle className="w-7 h-7" />
        </div>

        <h1 className="text-xl font-extrabold text-foreground mb-2">
          {isChunkError
            ? 'Atualização disponível'
            : 'Algo deu errado ao carregar esta tela'}
        </h1>

        <p className="text-sm text-muted-foreground mb-6 leading-relaxed">
          {isChunkError
            ? 'Uma nova versão do Prumo foi publicada. Recarregue o aplicativo para carregar os arquivos mais recentes.'
            : 'Ocorreu uma falha inesperada nesta página. Tente recarregar o aplicativo ou voltar para a tela inicial.'}
        </p>

        <div className="w-full flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="flex-1 flex items-center justify-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground font-bold py-3 px-4 rounded-xl shadow-sm shadow-primary/20 transition-all text-xs active:scale-95"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Recarregar aplicativo</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/', { replace: true })}
            className="flex-1 flex items-center justify-center gap-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-foreground font-bold py-3 px-4 rounded-xl transition-all text-xs active:scale-95"
          >
            <Home className="w-4 h-4" />
            <span>Voltar ao início</span>
          </button>
        </div>
      </div>
    </div>
  );
}
