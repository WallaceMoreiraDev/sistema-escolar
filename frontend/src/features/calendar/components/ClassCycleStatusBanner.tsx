import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  BellRing,
  CheckCircle2,
  Loader2,
  PauseCircle,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import type { SubgrupoTurma } from '@shared/types';
import { useAuth } from '@/features/auth/contexts/AuthContext';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { useLeaveClass } from '@/features/class-admin/hooks/useClassMembers';
import { useReconfirmSubgroup } from '@/features/class-admin/hooks/useClassCycle';
import { usePushNotifications } from '@/features/notifications/hooks/usePushNotifications';
import { ApiError } from '@/utils/apiError';
import { getErrorMessage } from '@/utils/errorMessages';

interface ClassCycleStatusBannerProps {
  hasEventsInPeriod: boolean;
  showPushCta?: boolean;
  onOpenReport?: () => void;
}

const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;

function readSeenCycleBanner(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function writeSeenCycleBanner(key: string): void {
  try {
    window.localStorage.setItem(key, '1');
  } catch {
    // Ignora falha de localStorage em modo privado
  }
}

/**
 * Card calmo de pausa entre ciclos (substitui os 5 cards secos LIVRE quando aguardando_virada).
 */
export function ClassCyclePauseCard({ showPushCta = true }: { showPushCta?: boolean }) {
  const { user } = useAuth();
  const { status: pushStatus, isToggling, enablePush } = usePushNotifications();
  const canManage = user?.role === 'LIDER' || user?.role === 'ADMIN';
  const showPushButton =
    showPushCta && (pushStatus === 'ready') && typeof enablePush === 'function';

  return (
    <div className="glass-card p-6 sm:p-8 rounded-2xl border border-amber-200/70 dark:border-amber-800/50 bg-gradient-to-br from-amber-500/5 via-transparent to-transparent text-center space-y-3">
      <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
        <PauseCircle className="w-6 h-6" />
      </div>
      <div className="space-y-1 max-w-md mx-auto">
        <h4 className="text-base font-extrabold text-slate-900 dark:text-white">
          Turma em pausa entre ciclos
        </h4>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          A liderança está preparando a sala para o próximo período letivo. Quando novas atividades forem cadastradas, elas aparecerão aqui.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
        {showPushButton && (
          <button
            type="button"
            disabled={isToggling}
            onClick={() => void enablePush()}
            className="px-4 py-2 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold inline-flex items-center gap-1.5 shadow-xs disabled:opacity-60 cursor-pointer"
          >
            {isToggling ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <BellRing className="w-3.5 h-3.5" />
            )}
            <span>Ativar avisos no celular</span>
          </button>
        )}
        {canManage && (
          <Link
            to="/app/painel-turma"
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-primary/40 inline-flex items-center gap-1.5"
          >
            <Settings className="w-3.5 h-3.5 text-primary" />
            <span>Gerenciar no Painel Turma</span>
          </Link>
        )}
      </div>
    </div>
  );
}

/**
 * Renderiza no máximo 1 card/faixa contextual de ciclo por vez seguindo prioridade estrita:
 * 1. arquivada -> 2. aguardando_virada (somente se houver eventos futuros) ->
 * 3. reconfirmação de subgrupo -> 4. aviso pós-virada dispensável.
 */
export function ClassCycleStatusBanner({
  hasEventsInPeriod,
  onOpenReport,
}: ClassCycleStatusBannerProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [pendingSubgroup, setPendingSubgroup] = useState<SubgrupoTurma | null>(null);
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);

  const leaveMutation = useLeaveClass();
  const reconfirmMutation = useReconfirmSubgroup();

  const turma = user?.turma;
  if (!turma) return null;

  const canManage = user.role === 'LIDER' || user.role === 'ADMIN';
  const statusCiclo = turma.statusCiclo || 'ativa';

  // Prioridade 1: Turma arquivada (somente leitura)
  if (statusCiclo === 'arquivada') {
    const handleConfirmNewClass = () => {
      leaveMutation.mutate(undefined, {
        onSuccess: () => {
          setShowLeaveModal(false);
          queryClient.invalidateQueries({ queryKey: ['me'] });
          toast.success('Você saiu da turma encerrada. Escolha ou crie sua nova turma.');
          navigate('/app/dashboard', { replace: true });
        },
        onError: (err) => {
          setShowLeaveModal(false);
          toast.error(
            err instanceof ApiError
              ? getErrorMessage(err.code, err.message)
              : 'Não foi possível sair da turma.'
          );
        },
      });
    };

    return (
      <>
        <div className="mb-5 p-4 rounded-2xl bg-slate-100/90 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <Archive className="w-5 h-5 text-slate-600 dark:text-slate-300 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                Turma encerrada (modo somente leitura)
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                O histórico desta sala continua acessível para consulta. Para acompanhar um novo ano, entre na sua nova turma.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowLeaveModal(true)}
              className="px-3.5 py-2 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              Entrar em nova turma
            </button>
            {canManage && (
              <Link
                to="/app/painel-turma"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap"
              >
                Gerenciar no Painel Turma
              </Link>
            )}
          </div>
        </div>

        <ConfirmModal
          isOpen={showLeaveModal}
          title="Entrar em uma nova turma?"
          message={`Você sairá da turma encerrada "${turma.nomeOficial}" para informar o código da sua nova sala.`}
          confirmText="Continuar"
          onConfirm={handleConfirmNewClass}
          onCancel={() => setShowLeaveModal(false)}
          isLoading={leaveMutation.isPending}
        />
      </>
    );
  }

  // Prioridade 2: Em pausa entre ciclos (só exibe faixa no topo se houver eventos futuros; senão ClassCyclePauseCard substitui os LIVRE)
  if (statusCiclo === 'aguardando_virada') {
    if (!hasEventsInPeriod) return null;

    return (
      <div className="mb-5 px-4 py-3 rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
        <div className="flex items-center gap-2.5 text-amber-900 dark:text-amber-200 font-medium">
          <PauseCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          <span>
            <strong>Turma em pausa entre ciclos:</strong> os eventos já agendados seguem visíveis abaixo.
          </span>
        </div>
        {canManage && (
          <Link
            to="/app/painel-turma"
            className="text-xs font-bold text-primary hover:underline shrink-0"
          >
            Gerenciar no Painel Turma
          </Link>
        )}
      </div>
    );
  }

  // Prioridade 3: Reconfirmação de subgrupo (1 toque)
  const needsSubgroupReconfirm =
    typeof user.subgrupoConfirmadoVersao === 'number' &&
    typeof turma.subgrupoCicloVersao === 'number' &&
    user.subgrupoConfirmadoVersao < turma.subgrupoCicloVersao;

  if (needsSubgroupReconfirm) {
    const handlePickSubgroup = async (subgrupo: SubgrupoTurma) => {
      setPendingSubgroup(subgrupo);
      try {
        await reconfirmMutation.mutateAsync(subgrupo);
        toast.success('Divisão confirmada para este ciclo.');
      } catch (err) {
        toast.error(
          err instanceof ApiError
            ? getErrorMessage(err.code, err.message)
            : 'Erro ao confirmar divisão.'
        );
      } finally {
        setPendingSubgroup(null);
      }
    };

    const options: Array<{ id: SubgrupoTurma; label: string }> = [
      { id: 'TURMA_A', label: 'Turma A' },
      { id: 'TURMA_B', label: 'Turma B' },
      { id: 'GERAL', label: 'Geral / Sem divisão' },
    ];

    return (
      <div className="mb-5 px-4 py-3 rounded-2xl bg-primary/5 border border-primary/20 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-xs">
          <Users className="w-4 h-4 text-primary shrink-0" />
          <span className="font-semibold text-slate-800 dark:text-slate-100">
            Novo ciclo iniciado ({turma.cicloLetivo || 'atual'}): confirme sua divisão na sala
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {options.map((opt) => (
            <button
              key={opt.id}
              type="button"
              disabled={reconfirmMutation.isPending}
              onClick={() => void handlePickSubgroup(opt.id)}
              className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-primary/50 text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              {pendingSubgroup === opt.id && <Loader2 className="w-3 h-3 animate-spin text-primary" />}
              <span>{opt.label}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // Prioridade 4: Aviso pós-virada dispensável (<= 14 dias)
  if (turma.viradaEm) {
    const viradaMs = new Date(turma.viradaEm).getTime();
    const isRecent = Number.isFinite(viradaMs) && Date.now() - viradaMs <= FOURTEEN_DAYS_MS;
    const storageKey = `prumo_cycle_seen_${turma.id}_${turma.viradaEm}`;

    if (isRecent && dismissedKey !== storageKey && !readSeenCycleBanner(storageKey)) {
      return (
        <div className="mb-5 px-4 py-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200/80 dark:border-emerald-800/50 flex items-start justify-between gap-3 text-xs">
          <div className="flex items-start gap-2.5 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div className="space-y-0.5 min-w-0">
              <p className="font-semibold text-slate-800 dark:text-slate-100">
                Turma atualizada para {turma.nomeOficial} (Ciclo {turma.cicloLetivo || 'atual'}).
                {turma.liderancaProvisoria ? ' Liderança provisória aguardando definição.' : ''}
              </p>
              {user.role === 'ALUNO' && onOpenReport && (
                <button
                  type="button"
                  onClick={onOpenReport}
                  className="text-[11px] font-bold text-primary hover:underline cursor-pointer"
                >
                  Mudou de turma ou dados desatualizados? Avisar a Administração
                </button>
              )}
            </div>
          </div>

          <button
            type="button"
            aria-label="Dispensar aviso de atualização"
            onClick={() => {
              writeSeenCycleBanner(storageKey);
              setDismissedKey(storageKey);
            }}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      );
    }
  }

  return null;
}
