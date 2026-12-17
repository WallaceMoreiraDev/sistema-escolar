import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { Session } from '@supabase/supabase-js';
import { supabase } from '../../../lib/supabase';
import { UserProfileDTO, SubgrupoTurma } from '@shared/types';
import { authApi } from '../api/authApi';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  clearOfflineCache,
  hydrateOfflineSnapshot,
  isPersistableOfflineQueryKey,
  saveOfflineSnapshot,
} from '@/utils/offlineCache';
import { ApiError } from '@/utils/apiError';
import { unsubscribeCurrentDevicePushSafely } from '@/features/notifications/api/notificationApi';

interface SignOutOptions {
  preservePushSubscription?: boolean;
}

interface AuthContextType {
  session: Session | null;
  user: UserProfileDTO | null | undefined;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  signOut: (options?: SignOutOptions) => Promise<void>;
  updateSubgrupo: (subgrupo: SubgrupoTurma) => Promise<UserProfileDTO>;
}

const AuthContext = createContext<AuthContextType>({
  session: null,
  user: null,
  isLoading: true,
  isError: false,
  error: null,
  signOut: async () => {},
  updateSubgrupo: async () => {
    throw new Error('AuthProvider não encontrado');
  },
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [hydratedUserId, setHydratedUserId] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const persistTimerRef = useRef<number | null>(null);
  const refreshPromiseRef = useRef<Promise<Session | null> | null>(null);

  const userId = session?.user?.id ?? null;

  /**
   * Renova o JWT da sessão de forma deduplicada (single-flight) exclusivamente
   * quando uma requisição recebe HTTP 401, evitando corrida com `autoRefreshToken`.
   */
  const refreshSessionSafely = useCallback(
    async (failedToken?: string): Promise<Session | null> => {
      if (refreshPromiseRef.current) {
        return refreshPromiseRef.current;
      }

      refreshPromiseRef.current = (async () => {
        try {
          const {
            data: { session: latestSession },
          } = await supabase.auth.getSession();

          if (latestSession?.access_token && latestSession.access_token !== failedToken) {
            setSession(latestSession);
            return latestSession;
          }

          const { data, error: refreshError } = await supabase.auth.refreshSession();
          if (refreshError) {
            const msg = refreshError.message?.toLowerCase() || '';
            const isNetworkError =
              msg.includes('fetch') || msg.includes('network') || msg.includes('timeout');
            if (isNetworkError) {
              throw refreshError;
            }
            return null;
          }

          if (!data.session) {
            return null;
          }

          setSession(data.session);
          return data.session;
        } finally {
          refreshPromiseRef.current = null;
        }
      })();

      return refreshPromiseRef.current;
    },
    []
  );

  useEffect(() => {
    let isMounted = true;
    let authEventReceived = false;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!isMounted) return;
      authEventReceived = true;
      setSession(nextSession);

      if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN' || event === 'SIGNED_OUT') {
        setIsInitializing(false);
      }
    });

    void supabase.auth
      .getSession()
      .then(({ data: { session: currentSession } }) => {
        if (!isMounted) return;
        if (!authEventReceived) {
          setSession(currentSession);
        }
        setIsInitializing(false);
      })
      .catch(() => {
        if (!isMounted) return;
        setIsInitializing(false);
      });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // Hidratação segura do cache offline (IndexedDB) escopada por userId + sincronização contínua com debounce
  useEffect(() => {
    if (!userId) {
      return;
    }

    let isCancelled = false;

    void hydrateOfflineSnapshot(userId, queryClient).finally(() => {
      if (!isCancelled) {
        setHydratedUserId(userId);
      }
    });

    const unsubscribeCache = queryClient.getQueryCache().subscribe((event) => {
      if (!event?.query) return;
      if (!isPersistableOfflineQueryKey(event.query.queryKey)) return;
      if (event.query.state.status !== 'success') return;

      if (persistTimerRef.current !== null) {
        window.clearTimeout(persistTimerRef.current);
      }

      persistTimerRef.current = window.setTimeout(() => {
        void saveOfflineSnapshot(userId, queryClient);
      }, 800);
    });

    return () => {
      isCancelled = true;
      unsubscribeCache();
      if (persistTimerRef.current !== null) {
        window.clearTimeout(persistTimerRef.current);
        persistTimerRef.current = null;
      }
    };
  }, [userId, queryClient]);

  const isHydratingOffline = Boolean(userId) && hydratedUserId !== userId;

  const {
    data: user,
    isLoading: isUserLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ['me', userId],
    queryFn: async () => {
      const {
        data: { session: latestSession },
      } = await supabase.auth.getSession();

      const activeToken = latestSession?.access_token || session?.access_token;
      if (!activeToken) {
        throw new Error('Sessão em atualização.');
      }

      try {
        return await authApi.getMe(activeToken);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          const refreshed = await refreshSessionSafely(activeToken);
          if (refreshed?.access_token && refreshed.access_token !== activeToken) {
            return await authApi.getMe(refreshed.access_token);
          }
        }
        throw err;
      }
    },
    enabled: !!session?.access_token && !isHydratingOffline,
    staleTime: 1000 * 45,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    refetchInterval: (query) => (query.state.data && !query.state.data.turma ? 45_000 : false),
    refetchIntervalInBackground: false,
    retry: (failureCount, err) => {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        return false;
      }
      return failureCount < 2;
    },
  });

  const signOut = useCallback(
    async (options?: SignOutOptions) => {
      const currentAccessToken = session?.access_token;

      if (!options?.preservePushSubscription) {
        try {
          // 1. No logout explícito, tenta desinscrever Web Push deste dispositivo (timeout curto para não travar offline)
          await unsubscribeCurrentDevicePushSafely(currentAccessToken);
        } catch {
          // Ignora falhas de rede no unsubscribe
        }
      }

      try {
        await supabase.auth.signOut();
      } finally {
        // 2. Limpa integralmente IndexedDB e Cache API de imagens (LGPD)
        await clearOfflineCache();
        // 3. Limpa sessão e cache em memória
        setSession(null);
        setHydratedUserId(null);
        queryClient.clear();
      }
    },
    [session?.access_token, queryClient]
  );

  const updateSubgrupo = useCallback(
    async (subgrupo: SubgrupoTurma): Promise<UserProfileDTO> => {
      if (!session?.access_token || !userId) {
        throw new Error('Usuário não autenticado.');
      }

      // Atualização otimista imediata no cache de 'me'
      queryClient.setQueryData<UserProfileDTO>(['me', userId], (old) =>
        old ? { ...old, subgrupoTurma: subgrupo } : old
      );

      try {
        const updatedUser = await authApi.updateSubgrupo(session.access_token, subgrupo);
        queryClient.setQueryData(['me', userId], updatedUser);
        return updatedUser;
      } catch (err) {
        queryClient.invalidateQueries({ queryKey: ['me', userId] });
        throw err;
      }
    },
    [session, userId, queryClient]
  );

  const isLoading = isInitializing || isHydratingOffline || (!!session && isUserLoading && !user);

  return (
    <AuthContext.Provider
      value={{ session, user, isLoading, isError, error, signOut, updateSubgrupo }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
