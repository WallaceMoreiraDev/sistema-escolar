import { useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, CheckCircle2, Flag, Loader2, Shield, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  useCreateClassCycleReport,
  useMyClassCycleReport,
} from '@/features/class-admin/hooks/useClassCycle';
import { ApiError } from '@/utils/apiError';
import { getErrorMessage } from '@/utils/errorMessages';

interface ReportCycleIssueModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function formatReportDateTimeBrt(iso: string): string {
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
 * Modal leve e privado para o aluno reportar liderança ou dados desatualizados à Administração Geral.
 * Carrega o reporte pendente e o último resolvido sob demanda apenas quando aberto (`enabled: isOpen`).
 */
export function ReportCycleIssueModal({ isOpen, onClose }: ReportCycleIssueModalProps) {
  const [motivo, setMotivo] = useState('');
  const [detalhes, setDetalhes] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: myReportRes, isLoading } = useMyClassCycleReport(isOpen);
  const createMutation = useCreateClassCycleReport();

  if (!isOpen) return null;

  const pendingReport = myReportRes?.data?.pendente ?? null;
  const lastResolvedReport = myReportRes?.data?.ultimoResolvido ?? null;
  const trimmedMotivo = motivo.trim();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (trimmedMotivo.length < 10) {
      setErrorMsg('Descreva o motivo com pelo menos 10 caracteres.');
      return;
    }

    try {
      await createMutation.mutateAsync({
        motivo: trimmedMotivo,
        detalhes: detalhes.trim() || null,
      });
      toast.success('Reporte enviado com privacidade para a Administração Geral.');
      setMotivo('');
      setDetalhes('');
      onClose();
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? getErrorMessage(err.code, err.message)
          : 'Não foi possível enviar o reporte. Tente novamente.';
      setErrorMsg(msg);
      toast.error(msg);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100000] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Avisar a Administração Geral"
        className="glass-panel w-full max-w-md rounded-3xl border border-slate-200/80 dark:border-slate-700/80 shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Flag className="w-4 h-4 text-primary shrink-0" />
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white truncate">
              Avisar a Administração Geral
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="p-2 rounded-full text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-800 flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
            <Shield className="w-4 h-4 text-primary shrink-0 mt-0.5" />
            <span>
              Este envio é privado e vai direto para a Administração Geral. Colegas e líderes da turma não têm acesso a ele.
            </span>
          </div>

          {isLoading ? (
            <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-primary" />
              <span>Verificando envios anteriores...</span>
            </div>
          ) : pendingReport ? (
            <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 space-y-2">
              <p className="text-xs font-extrabold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Você já possui um reporte em análise</span>
              </p>
              <p className="text-xs text-slate-700 dark:text-slate-200 font-medium whitespace-pre-line">
                {pendingReport.motivo}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Enviado em {formatReportDateTimeBrt(pendingReport.createdAt)}.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {lastResolvedReport && (
                <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 space-y-1.5">
                  <p className="text-xs font-extrabold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      Último reporte resolvido
                      {lastResolvedReport.resolvidoEm
                        ? ` em ${formatReportDateTimeBrt(lastResolvedReport.resolvidoEm)}`
                        : ''}
                    </span>
                  </p>
                  <p className="text-xs text-slate-700 dark:text-slate-200 whitespace-pre-line">
                    {lastResolvedReport.respostaAdmin ||
                      'Resolvido pela Administração sem observação adicional.'}
                  </p>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold">
                  <label htmlFor="cycle-report-motivo" className="text-slate-700 dark:text-slate-200">
                    O que precisa ser ajustado? *
                  </label>
                  <span className="text-slate-400">{motivo.length}/500</span>
                </div>
                <textarea
                  id="cycle-report-motivo"
                  rows={3}
                  minLength={10}
                  maxLength={500}
                  required
                  value={motivo}
                  onChange={(e) => {
                    setErrorMsg(null);
                    setMotivo(e.target.value);
                  }}
                  placeholder="Ex.: O líder anterior mudou de turma ou o ano da sala está desatualizado."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold">
                  <label htmlFor="cycle-report-detalhes" className="text-slate-700 dark:text-slate-200">
                    Detalhes adicionais (opcional)
                  </label>
                  <span className="text-slate-400">{detalhes.length}/1000</span>
                </div>
                <textarea
                  id="cycle-report-detalhes"
                  rows={2}
                  maxLength={1000}
                  value={detalhes}
                  onChange={(e) => setDetalhes(e.target.value)}
                  placeholder="Informações extras que ajudem a administração..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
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
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="px-4 py-2 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  {createMutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Enviar para Administração</span>
                </button>
              </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
