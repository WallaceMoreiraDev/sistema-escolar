import { useMutation, useQuery, keepPreviousData } from '@tanstack/react-query';
import type { SecurityIncidentType } from '@shared/types';
import { useAuth } from '@/features/auth/contexts/AuthContext';
import { ApiError } from '@/utils/apiError';
import { adminSystemApi } from '../api/adminSystemApi';

export function useRunDiagnostics() {
  const { session } = useAuth();
  const token = session?.access_token;

  return useMutation({
    mutationFn: async () => {
      if (!token) {
        throw new ApiError('UNAUTHORIZED', 401, undefined, 'Usuário não autenticado.');
      }
      return adminSystemApi.runDiagnostics(token);
    },
  });
}

export function useSecurityIncidents(page = 1, tipo?: SecurityIncidentType) {
  const { session, user } = useAuth();
  const token = session?.access_token;

  return useQuery({
    queryKey: ['admin-security-incidents', page, tipo ?? 'ALL'],
    queryFn: async () => {
      if (!token) {
        throw new ApiError('UNAUTHORIZED', 401, undefined, 'Usuário não autenticado.');
      }
      return adminSystemApi.listIncidents(token, { page, limit: 5, tipo });
    },
    enabled: Boolean(token && user?.role === 'ADMIN'),
    placeholderData: keepPreviousData,
    staleTime: 1000 * 30,
  });
}
