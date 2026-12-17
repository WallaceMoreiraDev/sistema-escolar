import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Archive,
  History,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { toast } from 'sonner';
import { StatusCicloTurma } from '@shared/types';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { ApiError } from '@/utils/apiError';
import { getErrorMessage } from '@/utils/errorMessages';
import {
  useArchivePreview,
  useClassCycleAudit,
  useRestoreArchivedEvents,
  useUpdateClassCycleStatus,
} from '../../hooks/useClassCycle';

interface ClassCycleSectionProps {
  turmaId?: string;
  cicloLetivo?: string;
  statusCiclo?: StatusCicloTurma;
  liderancaProvisoria?: boolean;
}

const AUDIT_ACTION_LABELS: Record<string, string> = {
  VIRADA_CICLO: 'Virada de ciclo concluída',
  STATUS_ALTERADO: 'Status do ciclo alterado',
  LIDERANCA_TRANSFERIDA: 'Liderança transferida',
  EVENTOS_RESTAURADOS: 'Eventos arquivados restaurados',
};

function formatDateTimePtBr(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Seção compacta "Ciclo Letivo & Virada" exibida no rodapé do Painel da Turma.
 */
export function ClassCycleSection({
  turmaId,
  cicloLetivo = '2026',
  statusCiclo = 'ativa',
  liderancaProvisoria = false,
}: ClassCycleSectionProps) {
  const navigate = useNavigate();
  const [showArchiveConfirm, setShowArchiveConfirm] = useState(false);

  const updateStatusMutation = useUpdateClassCycleStatus();
  const restoreMutation = useRestoreArchivedEvents();
  const { data: previewRes } = useArchivePreview(undefined, turmaId, true);
  const { data: auditRes } = useClassCycleAudit(1, 5, turmaId);

  const archivedBatches = previewRes?.data?.lotesArquivados ?? [];
  const auditLogs = auditRes?.data ?? [];

  const wizardPath = turmaId
    ? `/app/painel-turma/virada?turmaId=${turmaId}`
    : '/app/painel-turma/virada';

  const handleTogglePause = async () => {
    const nextStatus: StatusCicloTurma =
      statusCiclo === 'aguardando_virada' ? 'ativa' : 'aguardando_virada';
    try {
      await updateStatusMutation.mutateAsync({ turmaId, statusCiclo: nextStatus });
      toast.success(
        nextStatus === 'aguardando_virada'
          ? 'Turma colocada em pausa entre ciclos.'
          : 'Ciclo da turma retomado.'
      );
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? getErrorMessage(err.code, err.message)
          : 'Erro ao atualizar status do ciclo.'
      );
    }
  };

  const handleConfirmArchive = async () => {
    try {
      await updateStatusMutation.mutateAsync({ turmaId, statusCiclo: 'arquivada' });
      setShowArchiveConfirm(false);
      toast.success('Turma encerrada e arquivada em modo somente leitura.');
    } catch (err) {
      setShowArchiveConfirm(false);
      toast.error(
        err instanceof ApiError
          ? getErrorMessage(err.code, err.message)
          : 'Erro ao encerrar turma.'
      );
    }
  };

  const handleRestoreBatch = async (arquivadoEm: string) => {
    try {
      const res = await restoreMutation.mutateAsync({ turmaId, arquivadoEm });
      toast.success(
        `${res.data.eventosRestaurados} ${
          res.data.eventosRestaurados === 1 ? 'evento restaurado' : 'eventos restaurados'
        } para o calendário ativo.`
      );
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? getErrorMessage(err.code, err.message)
          : 'Erro ao restaurar lote de eventos.'
      );
    }
  };

  return (
    <section className="glass-card p-6 space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              Ciclo Letivo &amp; Virada
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
              Ciclo {cicloLetivo}
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                statusCiclo === 'ativa'
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : statusCiclo === 'aguardando_virada'
                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    : 'bg-slate-500/15 text-slate-600 dark:text-slate-300'
              }`}
            >
              {statusCiclo === 'ativa'
                ? 'Ativa'
                : statusCiclo === 'aguardando_virada'
                  ? 'Em pausa'
                  : 'Arquivada'}
            </span>
            {liderancaProvisoria && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                Liderança provisória
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Atualize a turma para o próximo ano/semestre, pause entre períodos ou restaure lotes arquivados.
          </p>
        </div>

        {statusCiclo !== 'arquivada' && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate(wizardPath)}
              className="px-4 py-2 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Iniciar Virada</span>
            </button>

            <button
              type="button"
              onClick={() => void handleTogglePause()}
              disabled={updateStatusMutation.isPending}
              className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              {statusCiclo === 'aguardando_virada' ? (
                <>
                  <PlayCircle className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Retomar ciclo</span>
                </>
              ) : (
                <>
                  <PauseCircle className="w-3.5 h-3.5 text-amber-500" />
                  <span>Pausar ciclo</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowArchiveConfirm(true)}
              disabled={updateStatusMutation.isPending}
              className="px-3.5 py-2 rounded-xl border border-rose-200 dark:border-rose-900/60 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <Archive className="w-3.5 h-3.5" />
              <span>Encerrar / Formar</span>
            </button>
          </div>
        )}
      </div>

      {/* Lotes disponíveis para restauração */}
      {archivedBatches.length > 0 && statusCiclo !== 'arquivada' && (
        <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-900/40 border border-slate-200/70 dark:border-slate-800 space-y-2.5">
          <p className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
            <RotateCcw className="w-3.5 h-3.5 text-primary" />
            <span>Lotes de eventos arquivados</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {archivedBatches.slice(0, 4).map((batch) => (
              <button
                key={batch.arquivadoEm}
                type="button"
                disabled={restoreMutation.isPending}
                onClick={() => void handleRestoreBatch(batch.arquivadoEm)}
                className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-primary/40 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <span>
                  {formatDateTimePtBr(batch.arquivadoEm)} ({batch.quantidade})
                </span>
                <span className="text-primary font-bold">Restaurar</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Histórico recente de auditoria */}
      {auditLogs.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-1.5">
            <History className="w-3.5 h-3.5" />
            <span>Histórico recente do ciclo</span>
          </p>
          <div className="divide-y divide-slate-100 dark:divide-slate-800/60 rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-white/50 dark:bg-slate-900/30">
            {auditLogs.map((log) => (
              <div
                key={log.id}
                className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
              >
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {AUDIT_ACTION_LABELS[log.acao] || log.acao}
                  {log.atorNome ? ` · ${log.atorNome}` : ''}
                </span>
                <span className="text-[11px] text-slate-400 dark:text-slate-500 whitespace-nowrap">
                  {formatDateTimePtBr(log.createdAt)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {statusCiclo === 'arquivada' && (
        <div className="p-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 font-medium">
          <ShieldAlert className="w-4 h-4 text-slate-500 shrink-0" />
          <span>
            Turma encerrada. Caso precise reativar, solicite ao Administrador Geral.
          </span>
        </div>
      )}

      <ConfirmModal
        isOpen={showArchiveConfirm}
        title="Encerrar e arquivar turma?"
        message="A turma entrará em modo somente leitura: nenhum novo evento, link ou ingresso será permitido, mas o histórico dos alunos será preservado."
        isDestructive={true}
        confirmText="Sim, encerrar turma"
        onConfirm={() => void handleConfirmArchive()}
        onCancel={() => setShowArchiveConfirm(false)}
        isLoading={updateStatusMutation.isPending}
      />
    </section>
  );
}
