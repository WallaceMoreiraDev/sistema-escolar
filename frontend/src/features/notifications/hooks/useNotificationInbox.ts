import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import type { ApiResponse, InboxNotificationsResponseDTO } from '@shared/types';
import { useAuth } from '@/features/auth/contexts/AuthContext';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { ApiError } from '@/utils/apiError';
import { notificationApi } from '../api/notificationApi';

const INBOX_PAGE_LIMIT = 5;

/**
 * Hook TanStack Query para o Inbox / Histórico de Notificações In-App.
 * Suporta paginação (5 itens/página), contagem de não lidas e atualização otimista de leitura.
 */
export function useNotificationInbox(page = 1) {
  const { session, user } = useAuth();
  const token = session?.access_token;
  const userId = user?.id ?? session?.user?.id ?? null;
  const isOnline = useOnlineStatus();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['notification-inbox', userId, page],
    queryFn: async () => {
      if (!token) {
        throw new ApiError('UNAUTHORIZED', 401, undefined, 'Usuário não autenticado.');
      }
      return notificationApi.listInbox(token, page, INBOX_PAGE_LIMIT);
    },
    enabled: Boolean(token && userId && isOnline),
    placeholderData: keepPreviousData,
    staleTime: 1000 * 60, // 1 minuto
    retry: false,
  });

  const markAsReadMutation = useMutation({
    mutationFn: async (notificationId: string) => {
      if (!token) {
        throw new ApiError('UNAUTHORIZED', 401, undefined, 'Usuário não autenticado.');
      }
      return notificationApi.markAsRead(token, notificationId);
    },
    onMutate: async (notificationId) => {
      const queryKey = ['notification-inbox', userId, page];
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<ApiResponse<InboxNotificationsResponseDTO>>(queryKey);

      if (previous?.data) {
        const target = previous.data.items.find((item) => item.id === notificationId);
        const wasUnread = target && !target.lidaEm;
        const nowIso = new Date().toISOString();

        queryClient.setQueryData<ApiResponse<InboxNotificationsResponseDTO>>(queryKey, {
          ...previous,
          data: {
            items: previous.data.items.map((item) =>
              item.id === notificationId && !item.lidaEm ? { ...item, lidaEm: nowIso } : item
            ),
            unreadCount: wasUnread
              ? Math.max(0, previous.data.unreadCount - 1)
              : previous.data.unreadCount,
          },
        });
      }

      return { previous };
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['notification-inbox', userId] });
    },
  });

  const markAllAsReadMutation = useMutation({
    mutationFn: async () => {
      if (!token) {
        throw new ApiError('UNAUTHORIZED', 401, undefined, 'Usuário não autenticado.');
      }
      return notificationApi.markAllAsRead(token);
    },
    onMutate: async () => {
      const queryKey = ['notification-inbox', userId, page];
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<ApiResponse<InboxNotificationsResponseDTO>>(queryKey);

      if (previous?.data) {
        const nowIso = new Date().toISOString();
        queryClient.setQueryData<ApiResponse<InboxNotificationsResponseDTO>>(queryKey, {
          ...previous,
          data: {
            items: previous.data.items.map((item) =>
              item.lidaEm ? item : { ...item, lidaEm: nowIso }
            ),
            unreadCount: 0,
          },
        });
      }

      return { previous };
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['notification-inbox', userId] });
    },
  });

  return {
    items: query.data?.data?.items ?? [],
    unreadCount: query.data?.data?.unreadCount ?? 0,
    pagination: query.data?.meta?.pagination ?? {
      page,
      limit: INBOX_PAGE_LIMIT,
      total: 0,
      totalPages: 1,
    },
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    markAsRead: (id: string) => markAsReadMutation.mutate(id),
    markAllAsRead: () => markAllAsReadMutation.mutate(),
    isMarkingAll: markAllAsReadMutation.isPending,
  };
}
