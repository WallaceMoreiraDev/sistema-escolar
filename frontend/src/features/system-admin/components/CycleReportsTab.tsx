import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Eye, Flag, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { ClassCycleReportDTO } from '@shared/types';
import { useAdminCycleReports } from '@/features/class-admin/hooks/useClassCycle';
import { CycleReportDetailModal, formatReportDateTimeBrt } from './CycleReportDetailModal';

/**
 * Aba de moderação de reportes de contestação de ciclo/liderança enviados por alunos.
 */
export function CycleReportsTab() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<'pendente' | 'resolvido' | 'todos'>('pendente');
  const [selectedReport, setSelectedReport] = useState<ClassCycleReportDTO | null>(null);

  const { data: res, isLoading, isFetching, isError, refetch } = useAdminCycleReports(
    page,
    10,
    statusFilter
  );

  const handleManualRefresh = async () => {
    try {
      await Promise.all([
        refetch(),
        queryClient.invalidateQueries({ queryKey: ['admin-pending-class-requests'] }),
      ]);
      toast.success('Reportes atualizados.');
    } catch {
      toast.error('Erro ao atualizar reportes.');
    }
  };

  const reports = res?.data ?? [];
  const pagination = res?.meta?.pagination;
  const totalPages = pagination?.totalPages ?? 1;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Reportes enviados por estudantes sobre liderança ou dados desatualizados da turma.
        </p>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => void handleManualRefresh()}
            disabled={isFetching}
            className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-primary ${isFetching ? 'animate-spin' : ''}`} />
            <span>Atualizar</span>
          </button>
          <select
            aria-label="Filtrar status dos reportes"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'pendente' | 'resolvido' | 'todos');
              setPage(1);
            }}
            className="min-w-0 w-full sm:w-auto px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-100 [color-scheme:light] dark:[color-scheme:dark] cursor-pointer"
          >
            <option value="pendente">Pendentes</option>
            <option value="resolvido">Resolvidos</option>
            <option value="todos">Todos</option>
          </select>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3 animate-pulse">
          <div className="glass-card p-5 h-24" />
          <div className="glass-card p-5 h-24" />
        </div>
      ) : isError ? (
        <div className="glass-card p-6 text-center text-sm font-bold text-rose-500">
          Erro ao carregar reportes de ciclo.
        </div>
      ) : reports.length === 0 ? (
        <div className="glass-card p-10 text-center space-y-2">
          <Flag className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm font-bold text-slate-800 dark:text-white">
            Nenhum reporte encontrado
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Não há contestação de ciclo com este filtro no momento.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {reports.map((report) => (
            <div
              key={report.id}
              className="glass-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4"
            >
              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-sm text-slate-900 dark:text-white">
                    {report.turmaNome || 'Turma'}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                      report.status === 'pendente'
                        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    }`}
                  >
                    {report.status}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    por {report.autorNome || 'Aluno'} · {formatReportDateTimeBrt(report.createdAt)}
                  </span>
                </div>
                <p className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 line-clamp-2">
                  {report.motivo}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedReport(report)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 shrink-0 cursor-pointer self-start sm:self-center"
              >
                <Eye className="w-3.5 h-3.5 text-primary" />
                <span>Ver detalhes</span>
              </button>
            </div>
          ))}

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 text-xs font-bold text-slate-500">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
              >
                &larr; Anterior
              </button>
              <span>
                Página {page} de {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
              >
                Próxima &rarr;
              </button>
            </div>
          )}
        </div>
      )}

      <CycleReportDetailModal
        report={selectedReport}
        onClose={() => setSelectedReport(null)}
      />
    </div>
  );
}
