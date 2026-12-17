import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, CheckCircle2, Clock, Flag, Loader2, MessageSquare, X } from 'lucide-react';
import { toast } from 'sonner';
import { ClassCycleReportDTO } from '@shared/types';
import { useResolveAdminCycleReport } from '@/features/class-admin/hooks/useClassCycle';
import { ApiError } from '@/utils/apiError';
import { getErrorMessage } from '@/utils/errorMessages';

interface CycleReportDetailModalProps {
  report: ClassCycleReportDTO | null;
  onClose: () => void;
}

export function formatReportDateTimeBrt(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const datePart = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
  const timePart = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
  return `${datePart} às ${timePart}`;
}

/**
 * Modal de leitura completa e resolução de reporte de ciclo/liderança com resposta opcional ao aluno.
 */
export function CycleReportDetailModal({ report, onClose }: CycleReportDetailModalProps) {
  const [respostaAdmin, setRespostaAdmin] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const resolveMutation = useResolveAdminCycleReport();

  useEffect(() => {
    setRespostaAdmin('');
    setErrorMsg(null);
  }, [report?.id]);

  useEffect(() => {
    if (!report) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !resolveMutation.isPending) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [report, onClose, resolveMutation.isPending]);

  if (!report) return null;

  const isPending = report.status === 'pendente';

  const handleResolve = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await resolveMutation.mutateAsync({
        reportId: report.id,
        respostaAdmin: respostaAdmin.trim() || null,
      });
      toast.success('Reporte marcado como resolvido e aluno notificado.');
      onClose();
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? getErrorMessage(err.code, err.message)
          : 'Erro ao resolver reporte.';
      setErrorMsg(msg);
      toast.error(msg);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={() => {
        if (!resolveMutation.isPending) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Detalhes do reporte de ciclo"
        className="glass-panel w-full max-w-lg max-h-[90vh] rounded-3xl border border-slate-200/80 dark:border-slate-700/80 shadow-2xl overflow-hidden flex flex-col bg-white dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Flag className="w-4 h-4 text-primary shrink-0" />
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white truncate">
              Detalhes do Reporte
            </h3>
          </div>
          <button
            type="button"
            disabled={resolveMutation.isPending}
            onClick={onClose}
            aria-label="Fechar"
            className="p-2 rounded-full text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-extrabold text-slate-900 dark:text-white">
              {report.turmaNome || 'Turma'}
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                isPending
                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
              }`}
            >
              {report.status}
            </span>
          </div>

          <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>
              Enviado por <strong className="text-slate-700 dark:text-slate-200">{report.autorNome || 'Aluno'}</strong>
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              {formatReportDateTimeBrt(report.createdAt)}
            </span>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Motivo</p>
            <p className="text-sm font-semibold text-slate-900 dark:text-white whitespace-pre-line">
              {report.motivo}
            </p>
            {report.detalhes && (
              <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/70 space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Detalhes adicionais
                </p>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 whitespace-pre-line">
                  {report.detalhes}
                </p>
              </div>
            )}
          </div>

          {!isPending ? (
            <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 space-y-1.5">
              <p className="text-xs font-extrabold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  Resolvido {report.resolvidoEm ? `em ${formatReportDateTimeBrt(report.resolvidoEm)}` : ''}
                </span>
              </p>
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 whitespace-pre-line">
                {report.respostaAdmin || 'Resolvido pela Administração sem observação adicional.'}
              </p>
            </div>
          ) : (
            <form onSubmit={handleResolve} className="space-y-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold">
                  <label
                    htmlFor="admin-report-reply"
                    className="text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-primary" />
                    <span>Resposta para o aluno (opcional)</span>
                  </label>
                  <span className="text-slate-400">{respostaAdmin.length}/1000</span>
                </div>
                <textarea
                  id="admin-report-reply"
                  rows={3}
                  maxLength={1000}
                  value={respostaAdmin}
                  onChange={(e) => {
                    setErrorMsg(null);
                    setRespostaAdmin(e.target.value);
                  }}
                  placeholder="Explique o ajuste feito ou oriente o aluno..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Ao resolver, o aluno receberá uma notificação no Inbox com este status e resposta.
                </p>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-700 dark:text-rose-300 font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={resolveMutation.isPending}
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
                >
                  Fechar
                </button>
                <button
                  type="submit"
                  disabled={resolveMutation.isPending}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  {resolveMutation.isPending ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                  <span>Marcar como resolvido</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
