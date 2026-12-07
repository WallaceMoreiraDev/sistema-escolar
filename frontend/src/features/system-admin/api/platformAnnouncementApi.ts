import type {
  ApiErrorResponse,
  ApiResponse,
  CreatePlatformAnnouncementPayload,
  PlatformAnnouncementDTO,
  UpdatePlatformAnnouncementPayload,
} from '@shared/types';
import {
  announcementIdParamSchema,
  announcementPaginationQuerySchema,
  createPlatformAnnouncementSchema,
  updatePlatformAnnouncementSchema,
} from '@shared/schemas/platformAnnouncementSchema';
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

export const platformAnnouncementApi = {
  /**
   * Lista comunicados dinâmicos da plataforma de forma paginada (GET /api/admin/comunicados).
   */
  async listAdminAnnouncements(
    token: string,
    page = 1,
    limit = 5
  ): Promise<ApiResponse<PlatformAnnouncementDTO[]>> {
    announcementPaginationQuerySchema.parse({ page, limit });

    const res = await fetch(
      `${API_URL}/api/admin/comunicados?page=${page}&limit=${limit}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (!res.ok) {
      throw await parseErrorResponse(res);
    }

    return (await res.json()) as ApiResponse<PlatformAnnouncementDTO[]>;
  },

  /**
   * Cria um novo banner ou modal dinâmico (POST /api/admin/comunicados).
   */
  async createAnnouncement(
    token: string,
    payload: CreatePlatformAnnouncementPayload
  ): Promise<ApiResponse<PlatformAnnouncementDTO>> {
    const validated = createPlatformAnnouncementSchema.parse(payload);

    const res = await fetch(`${API_URL}/api/admin/comunicados`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(validated),
    });

    if (!res.ok) {
      throw await parseErrorResponse(res);
    }

    return (await res.json()) as ApiResponse<PlatformAnnouncementDTO>;
  },

  /**
   * Atualiza um comunicado dinâmico existente (PUT /api/admin/comunicados/:id).
   */
  async updateAnnouncement(
    token: string,
    id: string,
    payload: UpdatePlatformAnnouncementPayload
  ): Promise<ApiResponse<PlatformAnnouncementDTO>> {
    announcementIdParamSchema.parse({ id });
    const validated = updatePlatformAnnouncementSchema.parse(payload);

    const res = await fetch(`${API_URL}/api/admin/comunicados/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(validated),
    });

    if (!res.ok) {
      throw await parseErrorResponse(res);
    }

    return (await res.json()) as ApiResponse<PlatformAnnouncementDTO>;
  },

  /**
   * Remove permanentemente um comunicado dinâmico (DELETE /api/admin/comunicados/:id).
   */
  async deleteAnnouncement(
    token: string,
    id: string
  ): Promise<ApiResponse<{ message: string }>> {
    announcementIdParamSchema.parse({ id });

    const res = await fetch(`${API_URL}/api/admin/comunicados/${id}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) {
      throw await parseErrorResponse(res);
    }

    return (await res.json()) as ApiResponse<{ message: string }>;
  },
};
