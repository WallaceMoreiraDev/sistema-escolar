import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AddGremioMemberPayload,
  CreateGremioRolePayload,
  UpdateGremioAdminPayload,
  UpdateGremioMemberPayload,
  UpdateGremioProfilePayload,
  UpdateGremioRolePayload,
} from '@shared/types';
import { CreateGremioNoticeInput } from '@shared/schemas/gremioSchema';
import { useAuth } from '@/features/auth/contexts/AuthContext';
import { gremioApi } from '../api/gremioApi';

export const GREMIO_QUERY_KEY = ['gremio-profile'] as const;

export function useGremioProfile() {
  const { session } = useAuth();
  const token = session?.access_token;

  return useQuery({
    queryKey: GREMIO_QUERY_KEY,
    queryFn: () => gremioApi.getProfile(token!),
    enabled: !!token,
    staleTime: 1000 * 60 * 2,
  });
}

export function useUpdateGremioAdmin() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token;

  return useMutation({
    mutationFn: (payload: UpdateGremioAdminPayload) => {
      if (!token) throw new Error('Não autenticado');
      return gremioApi.updateAdminConfig(token, payload);
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(GREMIO_QUERY_KEY, updated);
    },
  });
}

export function useUpdateGremioProfile() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token;

  return useMutation({
    mutationFn: (payload: UpdateGremioProfilePayload) => {
      if (!token) throw new Error('Não autenticado');
      return gremioApi.updateProfile(token, payload);
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(GREMIO_QUERY_KEY, updated);
    },
  });
}

export function useUploadGremioLogo() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token;

  return useMutation({
    mutationFn: (file: File) => {
      if (!token) throw new Error('Não autenticado');
      return gremioApi.uploadLogo(token, file);
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(GREMIO_QUERY_KEY, updated);
    },
  });
}

export function useRemoveGremioLogo() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token;

  return useMutation({
    mutationFn: () => {
      if (!token) throw new Error('Não autenticado');
      return gremioApi.removeLogo(token);
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(GREMIO_QUERY_KEY, updated);
    },
  });
}

export function useUploadGremioCover() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token;

  return useMutation({
    mutationFn: (file: File) => {
      if (!token) throw new Error('Não autenticado');
      return gremioApi.uploadCover(token, file);
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(GREMIO_QUERY_KEY, updated);
    },
  });
}

export function useRemoveGremioCover() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token;

  return useMutation({
    mutationFn: () => {
      if (!token) throw new Error('Não autenticado');
      return gremioApi.removeCover(token);
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(GREMIO_QUERY_KEY, updated);
    },
  });
}

export function useCreateGremioRole() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token;

  return useMutation({
    mutationFn: (payload: CreateGremioRolePayload) => {
      if (!token) throw new Error('Não autenticado');
      return gremioApi.createRole(token, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: GREMIO_QUERY_KEY });
    },
  });
}

export function useUpdateGremioRole() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token;

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateGremioRolePayload }) => {
      if (!token) throw new Error('Não autenticado');
      return gremioApi.updateRole(token, id, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: GREMIO_QUERY_KEY });
    },
  });
}

export function useDeleteGremioRole() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token;

  return useMutation({
    mutationFn: (id: string) => {
      if (!token) throw new Error('Não autenticado');
      return gremioApi.deleteRole(token, id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: GREMIO_QUERY_KEY });
    },
  });
}

export function useSearchGremioUsers(term: string, enabled: boolean) {
  const { session } = useAuth();
  const token = session?.access_token;
  const trimmed = term.trim();

  return useQuery({
    queryKey: ['gremio-users-search', trimmed],
    queryFn: () => gremioApi.searchUsers(token!, trimmed),
    enabled: Boolean(token && enabled && trimmed.length >= 2),
    staleTime: 1000 * 30,
  });
}

export function useAddGremioMember() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token;

  return useMutation({
    mutationFn: (payload: AddGremioMemberPayload) => {
      if (!token) throw new Error('Não autenticado');
      return gremioApi.addMember(token, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: GREMIO_QUERY_KEY });
    },
  });
}

export function useUpdateGremioMember() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token;

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateGremioMemberPayload }) => {
      if (!token) throw new Error('Não autenticado');
      return gremioApi.updateMember(token, id, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: GREMIO_QUERY_KEY });
    },
  });
}

export function useRemoveGremioMember() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token;

  return useMutation({
    mutationFn: (id: string) => {
      if (!token) throw new Error('Não autenticado');
      return gremioApi.removeMember(token, id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: GREMIO_QUERY_KEY });
    },
  });
}

export function useCreateGremioNotice() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token;

  return useMutation({
    mutationFn: (payload: CreateGremioNoticeInput) => {
      if (!token) throw new Error('Não autenticado');
      return gremioApi.createNotice(token, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notices'] });
    },
  });
}

export function useDeleteGremioNotice() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token;

  return useMutation({
    mutationFn: (id: string) => {
      if (!token) throw new Error('Não autenticado');
      return gremioApi.deleteNotice(token, id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notices'] });
    },
  });
}
