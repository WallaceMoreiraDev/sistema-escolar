import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/contexts/AuthContext';
import { ApiError } from '@/utils/apiError';
import { classCycleApi } from '../api/classCycleApi';
import type {
  AdminUpdateClassCyclePayload,
  CreateClassCycleReportPayload,
  ExecuteClassCyclePayload,
  RestoreArchivedEventsPayload,
  UpdateClassCycleStatusPayload,
} from '@shared/types';
import type { SubgrupoTurma } from '@shared/types/user.types';

function invalidateCycleRelatedQueries(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: ['admin-active-classes'] });
  queryClient.invalidateQueries({ queryKey: ['admin-class-details'] });
  queryClient.invalidateQueries({ queryKey: ['class-events'] });
  queryClient.invalidateQueries({ queryKey: ['admin-class-events'] });
  queryClient.invalidateQueries({ queryKey: ['useful-links'] });
  queryClient.invalidateQueries({ queryKey: ['class-members'] });
  queryClient.invalidateQueries({ queryKey: ['class-cycle-preview'] });
  queryClient.invalidateQueries({ queryKey: ['class-cycle-audit'] });
}

export function useArchivePreview(dataCorte?: string, turmaId?: string, enabled = true) {
  const { session, user } = useAuth();
  const token = session?.access_token;
  const hasAccess = !!user?.turma || (user?.role === 'ADMIN' && !!turmaId);

  return useQuery({
    queryKey: ['class-cycle-preview', dataCorte ?? null, turmaId ?? null],
    queryFn: () => {
      if (!token) throw new ApiError('UNAUTHORIZED', 401);
      return classCycleApi.getArchivePreview(token, dataCorte, turmaId);
    },
    enabled: !!token && hasAccess && enabled,
    staleTime: 1000 * 30,
  });
}

export function useClassCycleAudit(page = 1, limit = 5, turmaId?: string) {
  const { session, user } = useAuth();
  const token = session?.access_token;
  const hasAccess = !!user?.turma || (user?.role === 'ADMIN' && !!turmaId);

  return useQuery({
    queryKey: ['class-cycle-audit', page, limit, turmaId ?? null],
    queryFn: () => {
      if (!token) throw new ApiError('UNAUTHORIZED', 401);
      return classCycleApi.listAuditLogs(token, page, limit, turmaId);
    },
    enabled: !!token && hasAccess,
    placeholderData: keepPreviousData,
    staleTime: 1000 * 30,
  });
}

export function useExecuteClassCycle(options?: { skipMeInvalidation?: boolean }) {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token;

  return useMutation({
    mutationFn: (payload: ExecuteClassCyclePayload) => {
      if (!token) throw new ApiError('UNAUTHORIZED', 401);
      return classCycleApi.executeCycle(token, payload);
    },
    onSuccess: () => {
      if (!options?.skipMeInvalidation) {
        queryClient.invalidateQueries({ queryKey: ['me'] });
      }
      invalidateCycleRelatedQueries(queryClient);
    },
  });
}

export function useUpdateClassCycleStatus() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token;

  return useMutation({
    mutationFn: (payload: UpdateClassCycleStatusPayload) => {
      if (!token) throw new ApiError('UNAUTHORIZED', 401);
      return classCycleApi.updateStatus(token, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me'] });
      invalidateCycleRelatedQueries(queryClient);
    },
  });
}

export function useRestoreArchivedEvents() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token;

  return useMutation({
    mutationFn: (payload: RestoreArchivedEventsPayload) => {
      if (!token) throw new ApiError('UNAUTHORIZED', 401);
      return classCycleApi.restoreEvents(token, payload);
    },
    onSuccess: () => {
      invalidateCycleRelatedQueries(queryClient);
    },
  });
}

export function useAdminCycleReports(
  page = 1,
  limit = 10,
  status: 'pendente' | 'resolvido' | 'todos' = 'pendente'
) {
  const { session, user } = useAuth();
  const token = session?.access_token;
  const isAdmin = user?.role === 'ADMIN';

  return useQuery({
    queryKey: ['admin-cycle-reports', page, limit, status],
    queryFn: () => {
      if (!token) throw new ApiError('UNAUTHORIZED', 401);
      return classCycleApi.listAdminReports(token, page, limit, status);
    },
    enabled: !!token && isAdmin,
    placeholderData: keepPreviousData,
    staleTime: 20_000,
    refetchOnWindowFocus: true,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });
}

export function useAdminUpdateClassCycle() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token;

  return useMutation({
    mutationFn: ({ turmaId, payload }: { turmaId: string; payload: AdminUpdateClassCyclePayload }) => {
      if (!token) throw new ApiError('UNAUTHORIZED', 401);
      return classCycleApi.adminUpdateClassCycle(token, turmaId, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me'] });
      invalidateCycleRelatedQueries(queryClient);
    },
  });
}

export function useResolveAdminCycleReport() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token;

  return useMutation({
    mutationFn: ({
      reportId,
      respostaAdmin,
    }: {
      reportId: string;
      respostaAdmin?: string | null;
    }) => {
      if (!token) throw new ApiError('UNAUTHORIZED', 401);
      return classCycleApi.resolveAdminReport(token, reportId, { respostaAdmin });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-cycle-reports'] });
      queryClient.invalidateQueries({ queryKey: ['my-class-cycle-report'] });
    },
  });
}

export function useReconfirmSubgroup() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token;

  return useMutation({
    mutationFn: (subgrupo: SubgrupoTurma) => {
      if (!token) throw new ApiError('UNAUTHORIZED', 401);
      return classCycleApi.reconfirmSubgroup(token, subgrupo);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me'] });
      queryClient.invalidateQueries({ queryKey: ['class-events'] });
    },
  });
}

export function useMyClassCycleReport(enabled: boolean) {
  const { session, user } = useAuth();
  const token = session?.access_token;

  return useQuery({
    queryKey: ['my-class-cycle-report'],
    queryFn: () => {
      if (!token) throw new ApiError('UNAUTHORIZED', 401);
      return classCycleApi.getMyPendingReport(token);
    },
    enabled: !!token && !!user?.turma && enabled,
    staleTime: 1000 * 30,
  });
}

export function useCreateClassCycleReport() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token;

  return useMutation({
    mutationFn: (payload: CreateClassCycleReportPayload) => {
      if (!token) throw new ApiError('UNAUTHORIZED', 401);
      return classCycleApi.createReport(token, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-class-cycle-report'] });
      queryClient.invalidateQueries({ queryKey: ['admin-cycle-reports'] });
    },
  });
}
