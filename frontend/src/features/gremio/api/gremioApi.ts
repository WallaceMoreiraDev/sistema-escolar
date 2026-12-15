import {
  AddGremioMemberPayload,
  ApiErrorResponse,
  ApiResponse,
  CreateGremioRolePayload,
  GremioMemberDTO,
  GremioProfileDTO,
  GremioRoleDTO,
  GremioUserSearchItemDTO,
  NoticeDTO,
  UpdateGremioAdminPayload,
  UpdateGremioMemberPayload,
  UpdateGremioProfilePayload,
  UpdateGremioRolePayload,
} from '@shared/types';
import { CreateGremioNoticeInput } from '@shared/schemas/gremioSchema';
import { ApiError } from '@/utils/apiError';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const errorData = (await res.json().catch(() => null)) as ApiErrorResponse | null;
    throw new ApiError(
      errorData?.code || 'UNKNOWN_ERROR',
      res.status,
      errorData?.details,
      errorData?.message
    );
  }
  const body = (await res.json()) as ApiResponse<T>;
  return body.data;
}

export const gremioApi = {
  async getProfile(token: string): Promise<GremioProfileDTO> {
    const res = await fetch(`${API_URL}/api/gremio`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return parseJsonOrThrow<GremioProfileDTO>(res);
  },

  async updateAdminConfig(
    token: string,
    payload: UpdateGremioAdminPayload
  ): Promise<GremioProfileDTO> {
    const res = await fetch(`${API_URL}/api/admin/gremio`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    return parseJsonOrThrow<GremioProfileDTO>(res);
  },

  async updateProfile(
    token: string,
    payload: UpdateGremioProfilePayload
  ): Promise<GremioProfileDTO> {
    const res = await fetch(`${API_URL}/api/gremio/perfil`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    return parseJsonOrThrow<GremioProfileDTO>(res);
  },

  async uploadLogo(token: string, file: File): Promise<GremioProfileDTO> {
    const formData = new FormData();
    formData.append('file', file);

    const res = await fetch(`${API_URL}/api/gremio/logo`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
    return parseJsonOrThrow<GremioProfileDTO>(res);
  },

  async removeLogo(token: string): Promise<GremioProfileDTO> {
    const res = await fetch(`${API_URL}/api/gremio/logo`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    return parseJsonOrThrow<GremioProfileDTO>(res);
  },

  async uploadCover(token: string, file: File): Promise<GremioProfileDTO> {
    const formData = new FormData();
    formData.append('file', file);

    const res = await fetch(`${API_URL}/api/gremio/capa`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
    return parseJsonOrThrow<GremioProfileDTO>(res);
  },

  async removeCover(token: string): Promise<GremioProfileDTO> {
    const res = await fetch(`${API_URL}/api/gremio/capa`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    return parseJsonOrThrow<GremioProfileDTO>(res);
  },

  async createRole(token: string, payload: CreateGremioRolePayload): Promise<GremioRoleDTO> {
    const res = await fetch(`${API_URL}/api/gremio/cargos`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    return parseJsonOrThrow<GremioRoleDTO>(res);
  },

  async updateRole(
    token: string,
    id: string,
    payload: UpdateGremioRolePayload
  ): Promise<GremioRoleDTO> {
    const res = await fetch(`${API_URL}/api/gremio/cargos/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    return parseJsonOrThrow<GremioRoleDTO>(res);
  },

  async deleteRole(token: string, id: string): Promise<{ deleted: boolean }> {
    const res = await fetch(`${API_URL}/api/gremio/cargos/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    return parseJsonOrThrow<{ deleted: boolean }>(res);
  },

  async searchUsers(token: string, query: string): Promise<GremioUserSearchItemDTO[]> {
    const params = new URLSearchParams({ q: query });
    const res = await fetch(`${API_URL}/api/gremio/usuarios/buscar?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return parseJsonOrThrow<GremioUserSearchItemDTO[]>(res);
  },

  async addMember(token: string, payload: AddGremioMemberPayload): Promise<GremioMemberDTO> {
    const res = await fetch(`${API_URL}/api/gremio/membros`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    return parseJsonOrThrow<GremioMemberDTO>(res);
  },

  async updateMember(
    token: string,
    id: string,
    payload: UpdateGremioMemberPayload
  ): Promise<GremioMemberDTO> {
    const res = await fetch(`${API_URL}/api/gremio/membros/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    return parseJsonOrThrow<GremioMemberDTO>(res);
  },

  async removeMember(token: string, id: string): Promise<{ removed: boolean }> {
    const res = await fetch(`${API_URL}/api/gremio/membros/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    return parseJsonOrThrow<{ removed: boolean }>(res);
  },

  async createNotice(token: string, payload: CreateGremioNoticeInput): Promise<NoticeDTO> {
    const res = await fetch(`${API_URL}/api/gremio/avisos`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    return parseJsonOrThrow<NoticeDTO>(res);
  },

  async deleteNotice(token: string, id: string): Promise<{ deleted: boolean }> {
    const res = await fetch(`${API_URL}/api/gremio/avisos/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    return parseJsonOrThrow<{ deleted: boolean }>(res);
  },
};
