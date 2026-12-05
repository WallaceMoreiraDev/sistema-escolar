import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useAuth } from '@/features/auth/contexts/AuthContext';
import { getLastOfflineSyncTimestamp } from '@/utils/offlineCache';

/**
 * Faixa discreta e responsiva exibida no topo da área principal exclusivamente quando o usuário está offline.
 * Informa o horário da última sincronização salva localmente no IndexedDB.
 */
export function OfflineBanner() {
  const isOnline = useOnlineStatus();
  const { session } = useAuth();
  const userId = session?.user?.id;
  const [lastSyncAt, setLastSyncAt] = useState<number | null>(null);

  useEffect(() => {
    if (isOnline) return;

    let isCancelled = false;
    void getLastOfflineSyncTimestamp(userId).then((ts) => {
      if (!isCancelled) {
        setLastSyncAt(ts);
      }
    });

    return () => {
      isCancelled = true;
    };
  }, [isOnline, userId]);

  if (isOnline) return null;

  const formattedTime = lastSyncAt
    ? new Date(lastSyncAt).toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="relative z-20 w-full bg-amber-50/95 dark:bg-amber-950/70 border-b border-amber-200/80 dark:border-amber-800/60 backdrop-blur-md px-4 py-2.5 animate-in fade-in slide-in-from-top-2 duration-300"
    >
      <div className="max-w-5xl mx-auto flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold text-amber-900 dark:text-amber-200 text-center">
        <WifiOff className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
        <span>
          {formattedTime
            ? `Você está offline — exibindo dados salvos às ${formattedTime}.`
            : 'Você está offline — alguns dados podem estar desatualizados.'}
        </span>
      </div>
    </div>
  );
}
