import { useQuery } from '@tanstack/react-query';
import type { AdminGrowthDTO, AdminStatsDTO, ApiResponse } from '@shared/types';
import { useAuth } from '@/features/auth/contexts/AuthContext';
import { ApiError } from '@/utils/apiError';
import { adminStatsApi } from '../api/adminStatsApi';

/**
 * Hook TanStack Query para obter as estatísticas agregadas da plataforma (GET /api/admin/estatisticas).
 */
export function useAdminStats(turmaId?: string) {
  const { session, user } = useAuth();
  const token = session?.access_token;
  const isAdmin = user?.role === 'ADMIN';
  const normalizedTurmaId = turmaId?.trim() || undefined;

  return useQuery<ApiResponse<AdminStatsDTO>, ApiError>({
    queryKey: ['admin-stats', normalizedTurmaId || 'all'],
    queryFn: async () => {
      if (!token) {
        throw new ApiError('UNAUTHORIZED', 401, undefined, 'Usuário não autenticado.');
      }
      return adminStatsApi.getStats(token, normalizedTurmaId);
    },
    enabled: Boolean(token && isAdmin),
    staleTime: 1000 * 60, // 1 minuto de cache
  });
}

/**
 * Hook TanStack Query para obter métricas de crescimento e série diária por período.
 */
export function useAdminGrowth(params: {
  startDate: string;
  endDate: string;
  turmaId?: string;
}) {
  const { session, user } = useAuth();
  const token = session?.access_token;
  const isAdmin = user?.role === 'ADMIN';
  const normalizedTurmaId = params.turmaId?.trim() || undefined;

  return useQuery<ApiResponse<AdminGrowthDTO>, ApiError>({
    queryKey: ['admin-growth', params.startDate, params.endDate, normalizedTurmaId || 'all'],
    queryFn: async () => {
      if (!token) {
        throw new ApiError('UNAUTHORIZED', 401, undefined, 'Usuário não autenticado.');
      }
      return adminStatsApi.getGrowth(token, {
        startDate: params.startDate,
        endDate: params.endDate,
        turmaId: normalizedTurmaId,
      });
    },
    enabled: Boolean(token && isAdmin && params.startDate && params.endDate),
    staleTime: 1000 * 60, // 1 minuto de cache
  });
}
