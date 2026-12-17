import { useState } from 'react';
import { Bell, ChevronLeft, ChevronRight, ShieldCheck, UserCheck } from 'lucide-react';
import { ModoLiderancaCiclo } from '@shared/types';
import { useClassMembers } from '../../hooks/useClassMembers';
import { useAuth } from '@/features/auth/contexts/AuthContext';

export interface CycleLeadershipValues {
  modoLideranca: ModoLiderancaCiclo;
  novoLiderId: string | null;
}

interface CycleLeadershipStepProps {
  turmaId?: string;
  values: CycleLeadershipValues;
  onChange: (next: CycleLeadershipValues) => void;
}

/**
 * Passo 3 do Assistente de Virada: Definição de liderança e aviso de notificação.
 */
export function CycleLeadershipStep({ turmaId, values, onChange }: CycleLeadershipStepProps) {
  const { user } = useAuth();
  const [memberPage, setMemberPage] = useState(1);
  const { data: membersRes, isLoading } = useClassMembers(memberPage, turmaId);

  const members = membersRes?.data ?? [];
  const pagination = membersRes?.meta?.pagination;
  const totalPages = pagination?.totalPages ?? 1;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
          3. Liderança do Novo Ciclo
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Defina quem responderá pela turma neste ciclo. Você pode atuar provisoriamente até a eleição.
        </p>
      </div>

      <div className="space-y-2.5">
        <label className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 flex items-start gap-3 cursor-pointer">
          <input
            type="radio"
            name="modo-lideranca"
            checked={values.modoLideranca === 'continuar'}
            onChange={() => onChange({ modoLideranca: 'continuar', novoLiderId: null })}
            className="mt-0.5"
          />
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-white">
              Continuar na liderança normalmente
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Mantém os líderes atuais sem marcação provisória.
            </p>
          </div>
        </label>

        <label className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 flex items-start gap-3 cursor-pointer">
          <input
            type="radio"
            name="modo-lideranca"
            checked={values.modoLideranca === 'provisoria'}
            onChange={() => onChange({ modoLideranca: 'provisoria', novoLiderId: null })}
            className="mt-0.5"
          />
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <span>Liderança provisória (aguardando eleição)</span>
              <ShieldCheck className="w-4 h-4 text-amber-500 shrink-0" />
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Exibe selo de liderança interina até a definição do representante oficial.
            </p>
          </div>
        </label>

        <label className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 flex items-start gap-3 cursor-pointer">
          <input
            type="radio"
            name="modo-lideranca"
            checked={values.modoLideranca === 'transferir'}
            onChange={() => onChange({ ...values, modoLideranca: 'transferir' })}
            className="mt-0.5"
          />
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <span>Transferir liderança agora para outro membro</span>
              <UserCheck className="w-4 h-4 text-primary shrink-0" />
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Promove o colega escolhido a líder e encerra sua liderança atual nesta turma.
            </p>
          </div>
        </label>
      </div>

      {values.modoLideranca === 'transferir' && (
        <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Selecione o novo líder (página {memberPage} de {totalPages})
            </p>
            {totalPages > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setMemberPage((p) => Math.max(1, p - 1))}
                  disabled={memberPage <= 1}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                  aria-label="Página anterior de membros"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setMemberPage((p) => Math.min(totalPages, p + 1))}
                  disabled={memberPage >= totalPages}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                  aria-label="Próxima página de membros"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {isLoading ? (
            <p className="text-xs text-slate-400">Carregando membros da turma...</p>
          ) : (
            <div className="divide-y divide-slate-200/70 dark:divide-slate-800 rounded-xl border border-slate-200/70 dark:border-slate-800 overflow-hidden">
              {members.map((member) => {
                const isAlreadyLeader = member.role === 'LIDER' || member.id === user?.id;
                const isSelected = values.novoLiderId === member.id;
                return (
                  <button
                    key={member.id}
                    type="button"
                    disabled={isAlreadyLeader}
                    onClick={() => onChange({ ...values, novoLiderId: member.id })}
                    className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2 text-xs transition-colors ${
                      isAlreadyLeader
                        ? 'opacity-50 cursor-not-allowed bg-slate-50 dark:bg-slate-900/40'
                        : isSelected
                          ? 'bg-primary/10 text-primary font-bold cursor-pointer'
                          : 'hover:bg-slate-100/70 dark:hover:bg-slate-800/60 cursor-pointer'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 dark:text-white truncate">
                        {member.nome}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {member.email}
                      </p>
                    </div>
                    <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {member.role === 'LIDER'
                        ? 'Líder atual'
                        : member.role === 'ADMIN'
                          ? 'Admin'
                          : isSelected
                            ? 'Selecionado'
                            : 'Selecionar'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div className="p-3.5 rounded-2xl bg-sky-50/80 dark:bg-sky-950/30 border border-sky-200/80 dark:border-sky-800/60 flex items-start gap-2.5 text-xs text-sky-900 dark:text-sky-200 font-medium">
        <Bell className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
        <span>
          Ao concluir a virada, todos os alunos da turma receberão uma notificação no Inbox e por Web Push (nos aparelhos com notificações ativadas) informando a atualização do ciclo.
        </span>
      </div>
    </div>
  );
}
