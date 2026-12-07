import type {
  ActiveAnnouncementsResponseDTO,
  ApiErrorResponse,
  ApiResponse,
  DismissAnnouncementResponseDTO,
} from '@shared/types';
import { announcementIdParamSchema } from '@shared/schemas/platformAnnouncementSchema';
import { ApiError } from '@/utils/apiError';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

async function parseErrorResponse(res: Response): Promise<ApiError> {
  const errorData = (await res.json().catch(() => null)) as ApiErrorResponse | null;
  return new ApiError(
    errorData?.code || 'UNKNOWN_ERROR',
    res.status,
    errorData?.details,
    errorData?.message
  );
}

export const activeAnnouncementApi = {
  /**
   * Busca os banners (até 3) e modal (no máximo 1) ativos para o usuário autenticado
   * (GET /api/comunicados-ativos).
   */
  async getActiveAnnouncements(
    token: string
  ): Promise<ApiResponse<ActiveAnnouncementsResponseDTO>> {
    const res = await fetch(`${API_URL}/api/comunicados-ativos`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) {
      throw await parseErrorResponse(res);
    }

    return (await res.json()) as ApiResponse<ActiveAnnouncementsResponseDTO>;
  },

  /**
   * Registra a dispensa idempotente e cross-device de um comunicado dispensável
   * (POST /api/comunicados-ativos/:id/dispensar).
   */
  async dismissAnnouncement(
    token: string,
    id: string
  ): Promise<ApiResponse<DismissAnnouncementResponseDTO>> {
    announcementIdParamSchema.parse({ id });

    const res = await fetch(`${API_URL}/api/comunicados-ativos/${id}/dispensar`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) {
      throw await parseErrorResponse(res);
    }

    return (await res.json()) as ApiResponse<DismissAnnouncementResponseDTO>;
  },
};
