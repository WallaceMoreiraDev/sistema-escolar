import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  ActiveAnnouncementsResponseDTO,
  ApiResponse,
  DismissAnnouncementResponseDTO,
} from '@shared/types';
import { useAuth } from '@/features/auth/contexts/AuthContext';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { ApiError } from '@/utils/apiError';
import { activeAnnouncementApi } from '../api/activeAnnouncementApi';

/**
 * Hook TanStack Query para buscar os comunicados ativos (banners + modal) do usuário logado.
 */
export function useActiveAnnouncements() {
  const { session, user } = useAuth();
  const isOnline = useOnlineStatus();
  const token = session?.access_token;
  const userId = user?.id;

  return useQuery<ApiResponse<ActiveAnnouncementsResponseDTO>, ApiError>({
    queryKey: ['active-announcements', userId],
    queryFn: async () => {
      if (!token) {
        throw new ApiError('UNAUTHORIZED', 401, undefined, 'Usuário não autenticado.');
      }
      return activeAnnouncementApi.getActiveAnnouncements(token);
    },
    enabled: Boolean(token && user?.onboardingConcluido && isOnline),
    staleTime: 1000 * 60 * 2, // 2 minutos de cache
    retry: false,
  });
}

/**
 * Hook de mutação otimista para dispensar banner ou modal dinâmico.
 * Remove o item imediatamente do cache local com rollback automático em caso de erro.
 */
export function useDismissAnnouncement() {
  const queryClient = useQueryClient();
  const { session, user } = useAuth();
  const token = session?.access_token;
  const userId = user?.id;

  return useMutation<
    ApiResponse<DismissAnnouncementResponseDTO>,
    ApiError,
    string,
    { previous?: ApiResponse<ActiveAnnouncementsResponseDTO> }
  >({
    mutationFn: async (id: string) => {
      if (!token) {
        throw new ApiError('UNAUTHORIZED', 401, undefined, 'Usuário não autenticado.');
      }
      return activeAnnouncementApi.dismissAnnouncement(token, id);
    },
    onMutate: async (id: string) => {
      const queryKey = ['active-announcements', userId];
      await queryClient.cancelQueries({ queryKey });

      const previous =
        queryClient.getQueryData<ApiResponse<ActiveAnnouncementsResponseDTO>>(queryKey);

      if (previous?.data) {
        queryClient.setQueryData<ApiResponse<ActiveAnnouncementsResponseDTO>>(queryKey, {
          ...previous,
          data: {
            banners: previous.data.banners.filter((banner) => banner.id !== id),
            modal: previous.data.modal?.id === id ? null : previous.data.modal,
          },
        });
      }

      return { previous };
    },
    onError: (_err, _id, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['active-announcements', userId], context.previous);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['active-announcements', userId] });
    },
  });
}
