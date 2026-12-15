import type {
  AdminGrowthDTO,
  AdminStatsDTO,
  ApiErrorResponse,
  ApiResponse,
} from '@shared/types';
import {
  adminGrowthQuerySchema,
  adminStatsQuerySchema,
} from '@shared/schemas/platformAnnouncementSchema';
import { ApiError } from '@/utils/apiError';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export const adminStatsApi = {
  /**
   * Busca as estatísticas agregadas da plataforma para o Admin Geral (GET /api/admin/estatisticas).
   * Permite filtrar opcionalmente por `turmaId`.
   */
  async getStats(token: string, turmaId?: string): Promise<ApiResponse<AdminStatsDTO>> {
    const normalizedTurmaId = turmaId?.trim() || undefined;
    if (normalizedTurmaId) {
      adminStatsQuerySchema.parse({ turmaId: normalizedTurmaId });
    }

    const queryString = normalizedTurmaId
      ? `?turmaId=${encodeURIComponent(normalizedTurmaId)}`
      : '';

    const res = await fetch(`${API_URL}/api/admin/estatisticas${queryString}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) {
      const errorData = (await res.json().catch(() => null)) as ApiErrorResponse | null;
      throw new ApiError(
        errorData?.code || 'UNKNOWN_ERROR',
        res.status,
        errorData?.details,
        errorData?.message
      );
    }

    return (await res.json()) as ApiResponse<AdminStatsDTO>;
  },

  /**
   * Busca métricas de crescimento e série diária por período (GET /api/admin/estatisticas/crescimento).
   */
  async getGrowth(
    token: string,
    params: { startDate: string; endDate: string; turmaId?: string }
  ): Promise<ApiResponse<AdminGrowthDTO>> {
    const normalizedTurmaId = params.turmaId?.trim() || undefined;
    adminGrowthQuerySchema.parse({
      startDate: params.startDate,
      endDate: params.endDate,
      turmaId: normalizedTurmaId,
    });

    const searchParams = new URLSearchParams({
      startDate: params.startDate,
      endDate: params.endDate,
    });
    if (normalizedTurmaId) {
      searchParams.append('turmaId', normalizedTurmaId);
    }

    const res = await fetch(
      `${API_URL}/api/admin/estatisticas/crescimento?${searchParams.toString()}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (!res.ok) {
      const errorData = (await res.json().catch(() => null)) as ApiErrorResponse | null;
      throw new ApiError(
        errorData?.code || 'UNKNOWN_ERROR',
        res.status,
        errorData?.details,
        errorData?.message
      );
    }

    return (await res.json()) as ApiResponse<AdminGrowthDTO>;
  },
};
