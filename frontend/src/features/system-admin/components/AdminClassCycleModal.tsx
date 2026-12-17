import { useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, RefreshCw, X } from 'lucide-react';
import { toast } from 'sonner';
import { ActiveClassDTO, StatusCicloTurma } from '@shared/types';
import { useClassMembers } from '@/features/class-admin/hooks/useClassMembers';
import { useAdminUpdateClassCycle } from '@/features/class-admin/hooks/useClassCycle';
import { ApiError } from '@/utils/apiError';
import { getErrorMessage } from '@/utils/errorMessages';

interface AdminClassCycleModalProps {
  turma: ActiveClassDTO | null;
  onClose: () => void;
}

/**
 * Modal enxuto para o Admin Geral pausar/retomar/arquivar ou transferir liderança de uma turma.
 */
export function AdminClassCycleModal({ turma, onClose }: AdminClassCycleModalProps) {
  const [statusCiclo, setStatusCiclo] = useState<StatusCicloTurma>(
    turma?.statusCiclo || 'ativa'
  );
  const [memberPage, setMemberPage] = useState(1);
  const [selectedLeaderId, setSelectedLeaderId] = useState<string>('');

  const { data: membersRes, isLoading: isLoadingMembers } = useClassMembers(
    memberPage,
    turma?.id
  );
  const updateMutation = useAdminUpdateClassCycle();

  if (!turma) return null;

  const members = membersRes?.data ?? [];
  const totalPages = membersRes?.meta?.pagination?.totalPages ?? 1;

  const handleSaveStatus = async () => {
    try {
      await updateMutation.mutateAsync({
        turmaId: turma.id,
        payload: { statusCiclo },
      });
      toast.success('Status do ciclo atualizado com sucesso.');
      onClose();
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? getErrorMessage(err.code, err.message)
          : 'Erro ao atualizar status do ciclo.'
      );
    }
  };

  const handleTransferLeader = async () => {
    if (!selectedLeaderId) return;
    try {
      await updateMutation.mutateAsync({
        turmaId: turma.id,
        payload: { novoLiderId: selectedLeaderId },
      });
      toast.success('Liderança da turma transferida e alunos notificados.');
      onClose();
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? getErrorMessage(err.code, err.message)
          : 'Erro ao transferir liderança.'
      );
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
        aria-label="Gerenciar Ciclo da Turma"
        className="glass-panel w-full max-w-lg rounded-3xl border border-slate-200/80 dark:border-slate-700/80 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <RefreshCw className="w-4 h-4 text-primary shrink-0" />
            <div className="min-w-0">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white truncate">
                Ciclo e Liderança
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {turma.nomeOficial} • Ciclo {turma.cicloLetivo || '2026'}
              </p>
            </div>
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

        <div className="p-6 space-y-6 overflow-y-auto">
          {/* Status do ciclo */}
          <div className="space-y-2.5">
            <label
              htmlFor="admin-cycle-status-select"
              className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
            >
              Alterar status do ciclo
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <select
                id="admin-cycle-status-select"
                value={statusCiclo}
                onChange={(e) => setStatusCiclo(e.target.value as StatusCicloTurma)}
                className="min-w-0 w-full flex-1 px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold text-slate-900 dark:text-white [color-scheme:light] dark:[color-scheme:dark] cursor-pointer"
              >
                <option value="ativa">Ativa</option>
                <option value="aguardando_virada">Em pausa (aguardando virada)</option>
                <option value="arquivada">Arquivada (somente leitura)</option>
              </select>
              <button
                type="button"
                disabled={updateMutation.isPending}
                onClick={() => void handleSaveStatus()}
                className="px-4 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold shrink-0 disabled:opacity-50 cursor-pointer"
              >
                Aplicar Status
              </button>
            </div>
          </div>

          {/* Transferir liderança */}
          <div className="space-y-3 pt-4 border-t border-slate-200/70 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Promover / Transferir liderança (pág. {memberPage}/{totalPages})
              </span>
              {totalPages > 1 && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setMemberPage((p) => Math.max(1, p - 1))}
                    disabled={memberPage <= 1}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                    aria-label="Página anterior"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setMemberPage((p) => Math.min(totalPages, p + 1))}
                    disabled={memberPage >= totalPages}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                    aria-label="Próxima página"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            {isLoadingMembers ? (
              <p className="text-xs text-slate-400">Carregando membros...</p>
            ) : members.length === 0 ? (
              <p className="text-xs text-slate-500">Nenhum membro encontrado nesta turma.</p>
            ) : (
              <div className="divide-y divide-slate-200/70 dark:divide-slate-800 rounded-xl border border-slate-200/70 dark:border-slate-800 overflow-hidden">
                {members.map((m) => {
                  const isLeader = m.role === 'LIDER';
                  const isSelected = selectedLeaderId === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      disabled={isLeader}
                      onClick={() => setSelectedLeaderId(m.id)}
                      className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2 text-xs transition-colors ${
                        isLeader
                          ? 'opacity-50 cursor-not-allowed bg-slate-50 dark:bg-slate-900/40'
                          : isSelected
                            ? 'bg-primary/10 text-primary font-bold cursor-pointer'
                            : 'hover:bg-slate-100/70 dark:hover:bg-slate-800/60 cursor-pointer'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 dark:text-white truncate">
                          {m.nome}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {m.email}
                        </p>
                      </div>
                      <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {isLeader ? 'Líder atual' : isSelected ? 'Selecionado' : m.role}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              disabled={!selectedLeaderId || updateMutation.isPending}
              onClick={() => void handleTransferLeader()}
              className="w-full px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold disabled:opacity-40 cursor-pointer"
            >
              Confirmar Transferência de Liderança
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
