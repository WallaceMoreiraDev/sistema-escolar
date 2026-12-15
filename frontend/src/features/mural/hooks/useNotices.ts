import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/contexts/AuthContext';
import { noticeApi } from '../api/noticeApi';
import { CreateNoticePayload, UpdateNoticePayload } from '@shared/types';
import { ApiError } from '@/utils/apiError';

/**
 * Hook para listagem paginada de avisos gerais do mural (5 itens por página).
 */
export function useNotices(
  page: number = 1,
  origem: 'todos' | 'escola' | 'gremio' = 'todos'
) {
  const { session } = useAuth();
  const token = session?.access_token;

  return useQuery({
    queryKey: ['notices', page, origem],
    queryFn: () => noticeApi.getNotices(token!, page, origem),
    enabled: !!token,
    placeholderData: keepPreviousData,
    staleTime: 1000 * 60 * 2, // 2 minutos de cache
  });
}

/**
 * Hook para buscar detalhes de um aviso específico por ID.
 */
export function useNotice(id?: string) {
  const { session } = useAuth();
  const token = session?.access_token;

  return useQuery({
    queryKey: ['notice', id],
    queryFn: () => noticeApi.getNoticeById(token!, id!),
    enabled: !!id && !!token,
  });
}

/**
 * Hook de mutação para criar aviso geral (ADMIN).
 */
export function useCreateNotice() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token;

  return useMutation({
    mutationFn: (data: CreateNoticePayload) => {
      if (!token) throw new Error('Não autenticado');
      return noticeApi.createNotice(token, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notices'] });
    },
  });
}

/**
 * Hook de mutação para editar aviso geral (ADMIN).
 */
export function useUpdateNotice() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token;

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateNoticePayload }) => {
      if (!token) throw new Error('Não autenticado');
      return noticeApi.updateNotice(token, id, data);
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['notices'] });
      queryClient.invalidateQueries({ queryKey: ['notice', variables.id] });
    },
  });
}

/**
 * Hook de mutação para realizar upload de imagem de destaque do aviso (ADMIN).
 */
export function useUploadNoticeImage() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token;

  return useMutation({
    mutationFn: ({ id, file }: { id: string; file: File }) => {
      if (!token) throw new Error('Não autenticado');
      return noticeApi.uploadNoticeImage(token, id, file);
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['notices'] });
      queryClient.invalidateQueries({ queryKey: ['notice', variables.id] });
    },
  });
}

/**
 * Hook de mutação para remover imagem de destaque do aviso (ADMIN).
 */
export function useRemoveNoticeImage() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token;

  return useMutation({
    mutationFn: (id: string) => {
      if (!token) throw new Error('Não autenticado');
      return noticeApi.removeNoticeImage(token, id);
    },
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: ['notices'] });
      queryClient.invalidateQueries({ queryKey: ['notice', id] });
    },
  });
}

/**
 * Hook de mutação para realizar upload de anexo físico de um aviso geral (ADMIN).
 * Rota: POST /api/avisos/:id/anexos
 */
export function useUploadNoticeAttachment() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token;

  return useMutation({
    mutationFn: ({ noticeId, file }: { noticeId: string; file: File }) => {
      if (!token) {
        throw new ApiError('UNAUTHORIZED', 401, undefined, 'Usuário não autenticado.');
      }
      return noticeApi.uploadNoticeAttachment(token, noticeId, file);
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['notices'] });
      queryClient.invalidateQueries({ queryKey: ['notice', variables.noticeId] });
    },
  });
}

/**
 * Hook de mutação para excluir um anexo físico de um aviso geral (ADMIN).
 * Rota: DELETE /api/avisos/:id/anexos/:anexoId
 */
export function useDeleteNoticeAttachment() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token;

  return useMutation({
    mutationFn: ({ noticeId, anexoId }: { noticeId: string; anexoId: string }) => {
      if (!token) {
        throw new ApiError('UNAUTHORIZED', 401, undefined, 'Usuário não autenticado.');
      }
      return noticeApi.deleteNoticeAttachment(token, noticeId, anexoId);
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['notices'] });
      queryClient.invalidateQueries({ queryKey: ['notice', variables.noticeId] });
    },
  });
}

/**
 * Hook de mutação para excluir aviso geral (ADMIN).
 */
export function useDeleteNotice() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token;

  return useMutation({
    mutationFn: (id: string) => {
      if (!token) throw new Error('Não autenticado');
      return noticeApi.deleteNotice(token, id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notices'] });
    },
  });
}
