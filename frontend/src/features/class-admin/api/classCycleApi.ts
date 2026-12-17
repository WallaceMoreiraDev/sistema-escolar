import {
  ActiveClassDTO,
  AdminUpdateClassCyclePayload,
  ApiErrorResponse,
  ApiResponse,
  ArchivePreviewDTO,
  ClassCycleAuditDTO,
  ClassCycleReportDTO,
  CreateClassCycleReportPayload,
  ExecuteClassCyclePayload,
  ExecuteClassCycleResponse,
  MyClassCycleReportsDTO,
  ResolveClassCycleReportPayload,
  RestoreArchivedEventsPayload,
  RestoreArchivedEventsResponse,
  StatusCicloTurma,
  UpdateClassCycleStatusPayload,
} from '@shared/types';
import { SubgrupoTurma } from '@shared/types/user.types';
import { ApiError } from '@/utils/apiError';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8787';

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
  return (await res.json()) as T;
}

export const classCycleApi = {
  async getArchivePreview(
    token: string,
    dataCorte?: string,
    turmaId?: string
  ): Promise<ApiResponse<ArchivePreviewDTO>> {
    const params = new URLSearchParams();
    if (dataCorte) params.append('dataCorte', dataCorte);
    if (turmaId) params.append('turmaId', turmaId);

    const qs = params.toString();
    const res = await fetch(
      `${API_URL}/api/turmas/ciclo/previa-arquivamento${qs ? `?${qs}` : ''}`,
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    return parseJsonOrThrow<ApiResponse<ArchivePreviewDTO>>(res);
  },

  async executeCycle(
    token: string,
    payload: ExecuteClassCyclePayload
  ): Promise<ApiResponse<ExecuteClassCycleResponse>> {
    const res = await fetch(`${API_URL}/api/turmas/ciclo/virada`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    return parseJsonOrThrow<ApiResponse<ExecuteClassCycleResponse>>(res);
  },

  async updateStatus(
    token: string,
    payload: UpdateClassCycleStatusPayload
  ): Promise<ApiResponse<{ turmaId: string; statusCiclo: StatusCicloTurma }>> {
    const res = await fetch(`${API_URL}/api/turmas/ciclo/status`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    return parseJsonOrThrow<ApiResponse<{ turmaId: string; statusCiclo: StatusCicloTurma }>>(res);
  },

  async restoreEvents(
    token: string,
    payload: RestoreArchivedEventsPayload
  ): Promise<ApiResponse<RestoreArchivedEventsResponse>> {
    const res = await fetch(`${API_URL}/api/turmas/ciclo/restaurar-eventos`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    return parseJsonOrThrow<ApiResponse<RestoreArchivedEventsResponse>>(res);
  },

  async listAuditLogs(
    token: string,
    page = 1,
    limit = 10,
    turmaId?: string
  ): Promise<ApiResponse<ClassCycleAuditDTO[]>> {
    const params = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (turmaId) params.append('turmaId', turmaId);

    const res = await fetch(`${API_URL}/api/turmas/ciclo/auditoria?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return parseJsonOrThrow<ApiResponse<ClassCycleAuditDTO[]>>(res);
  },

  async adminUpdateClassCycle(
    token: string,
    turmaId: string,
    payload: AdminUpdateClassCyclePayload
  ): Promise<
    ApiResponse<{
      turmaId: string;
      statusCiclo?: StatusCicloTurma;
      leadershipTransferred: boolean;
    }>
  > {
    const res = await fetch(`${API_URL}/api/admin/turmas/${turmaId}/ciclo`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    return parseJsonOrThrow(res);
  },

  async listAdminReports(
    token: string,
    page = 1,
    limit = 10,
    status: 'pendente' | 'resolvido' | 'todos' = 'pendente'
  ): Promise<ApiResponse<ClassCycleReportDTO[]>> {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(limit),
      status,
    });
    const res = await fetch(`${API_URL}/api/admin/reportes-ciclo?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return parseJsonOrThrow<ApiResponse<ClassCycleReportDTO[]>>(res);
  },

  async resolveAdminReport(
    token: string,
    reportId: string,
    payload?: ResolveClassCycleReportPayload
  ): Promise<ApiResponse<ClassCycleReportDTO>> {
    const res = await fetch(`${API_URL}/api/admin/reportes-ciclo/${reportId}/resolver`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ respostaAdmin: payload?.respostaAdmin ?? null }),
    });
    return parseJsonOrThrow<ApiResponse<ClassCycleReportDTO>>(res);
  },

  async getAdminClassDetails(token: string, turmaId: string): Promise<ApiResponse<ActiveClassDTO>> {
    const res = await fetch(`${API_URL}/api/admin/turmas/${turmaId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return parseJsonOrThrow<ApiResponse<ActiveClassDTO>>(res);
  },

  async reconfirmSubgroup(
    token: string,
    subgrupo: SubgrupoTurma
  ): Promise<ApiResponse<{ subgrupoTurma: SubgrupoTurma; subgrupoConfirmadoVersao: number }>> {
    const res = await fetch(`${API_URL}/api/turmas/ciclo/reconfirmar-subgrupo`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ subgrupo }),
    });
    return parseJsonOrThrow(res);
  },

  async getMyPendingReport(token: string): Promise<ApiResponse<MyClassCycleReportsDTO>> {
    const res = await fetch(`${API_URL}/api/turmas/ciclo/reportes/meu`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return parseJsonOrThrow<ApiResponse<MyClassCycleReportsDTO>>(res);
  },

  async createReport(
    token: string,
    payload: CreateClassCycleReportPayload
  ): Promise<ApiResponse<ClassCycleReportDTO>> {
    const res = await fetch(`${API_URL}/api/turmas/ciclo/reportes`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    return parseJsonOrThrow<ApiResponse<ClassCycleReportDTO>>(res);
  },
};
