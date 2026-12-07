import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type {
  ApiResponse,
  CreatePlatformAnnouncementPayload,
  PlatformAnnouncementDTO,
  UpdatePlatformAnnouncementPayload,
} from '@shared/types';
import { useAuth } from '@/features/auth/contexts/AuthContext';
import { ApiError } from '@/utils/apiError';
import { platformAnnouncementApi } from '../api/platformAnnouncementApi';

/**
 * Hook paginado para listar banners e modais no CMS do Admin Geral (5 itens por página).
 */
export function useAdminAnnouncements(page = 1, limit = 5) {
  const { session, user } = useAuth();
  const token = session?.access_token;
  const isAdmin = user?.role === 'ADMIN';

  return useQuery<ApiResponse<PlatformAnnouncementDTO[]>, ApiError>({
    queryKey: ['admin-announcements', page, limit],
    queryFn: async () => {
      if (!token) {
        throw new ApiError('UNAUTHORIZED', 401, undefined, 'Usuário não autenticado.');
      }
      return platformAnnouncementApi.listAdminAnnouncements(token, page, limit);
    },
    placeholderData: keepPreviousData,
    enabled: Boolean(token && isAdmin),
    staleTime: 1000 * 30,
  });
}

/**
 * Hook de mutação para criação de banner ou modal dinâmico.
 */
export function useCreateAnnouncement() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token;

  return useMutation<
    ApiResponse<PlatformAnnouncementDTO>,
    ApiError,
    CreatePlatformAnnouncementPayload
  >({
    mutationFn: async (payload) => {
      if (!token) {
        throw new ApiError('UNAUTHORIZED', 401, undefined, 'Usuário não autenticado.');
      }
      return platformAnnouncementApi.createAnnouncement(token, payload);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-announcements'] });
      void queryClient.invalidateQueries({ queryKey: ['active-announcements'] });
    },
  });
}

/**
 * Hook de mutação para atualização (conteúdo, segmentação ou toggle ativo/pausado) de comunicado.
 */
export function useUpdateAnnouncement() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token;

  return useMutation<
    ApiResponse<PlatformAnnouncementDTO>,
    ApiError,
    { id: string; payload: UpdatePlatformAnnouncementPayload }
  >({
    mutationFn: async ({ id, payload }) => {
      if (!token) {
        throw new ApiError('UNAUTHORIZED', 401, undefined, 'Usuário não autenticado.');
      }
      return platformAnnouncementApi.updateAnnouncement(token, id, payload);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-announcements'] });
      void queryClient.invalidateQueries({ queryKey: ['active-announcements'] });
    },
  });
}

/**
 * Hook de mutação para exclusão definitiva de comunicado dinâmico.
 */
export function useDeleteAnnouncement() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token;

  return useMutation<ApiResponse<{ message: string }>, ApiError, string>({
    mutationFn: async (id) => {
      if (!token) {
        throw new ApiError('UNAUTHORIZED', 401, undefined, 'Usuário não autenticado.');
      }
      return platformAnnouncementApi.deleteAnnouncement(token, id);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-announcements'] });
      void queryClient.invalidateQueries({ queryKey: ['active-announcements'] });
    },
  });
}
