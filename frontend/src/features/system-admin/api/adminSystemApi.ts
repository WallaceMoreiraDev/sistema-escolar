import type {
  ApiErrorResponse,
  ApiResponse,
  SecurityIncidentDTO,
  SecurityIncidentType,
  SystemDiagnosticsDTO,
} from '@shared/types';
import { ApiError } from '@/utils/apiError';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

async function parseErrorResponse(res: Response): Promise<never> {
  const errorData = (await res.json().catch(() => null)) as ApiErrorResponse | null;
  throw new ApiError(
    errorData?.code || 'UNKNOWN_ERROR',
    res.status,
    errorData?.details,
    errorData?.message
  );
}

export const adminSystemApi = {
  /**
   * Executa diagnóstico em tempo real dos serviços críticos (Banco, IA Gemini, Storage e Web Push).
   * Rota: POST /api/admin/sistema/diagnostico
   */
  async runDiagnostics(token: string): Promise<ApiResponse<SystemDiagnosticsDTO>> {
    const res = await fetch(`${API_URL}/api/admin/sistema/diagnostico`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) {
      await parseErrorResponse(res);
    }

    return (await res.json()) as ApiResponse<SystemDiagnosticsDTO>;
  },

  /**
   * Lista os incidentes de segurança registrados (paginado, 5 itens/página).
   * Rota: GET /api/admin/sistema/incidentes
   */
  async listIncidents(
    token: string,
    params: { page?: number; limit?: number; tipo?: SecurityIncidentType }
  ): Promise<ApiResponse<SecurityIncidentDTO[]>> {
    const searchParams = new URLSearchParams({
      page: String(params.page ?? 1),
      limit: String(params.limit ?? 5),
    });
    if (params.tipo) {
      searchParams.append('tipo', params.tipo);
    }

    const res = await fetch(`${API_URL}/api/admin/sistema/incidentes?${searchParams.toString()}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) {
      await parseErrorResponse(res);
    }

    return (await res.json()) as ApiResponse<SecurityIncidentDTO[]>;
  },
};
