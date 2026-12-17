import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Award,
  CheckCircle2,
  ExternalLink,
  Power,
  Search,
  Shield,
  UserCheck,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import {
  useGremioProfile,
  useSearchGremioUsers,
  useUpdateGremioAdmin,
} from '@/features/gremio/hooks/useGremio';
import { ApiError } from '@/utils/apiError';
import { getErrorMessage } from '@/utils/errorMessages';

export function GremioAdminSection() {
  const navigate = useNavigate();
  const { data: gremio, isLoading, isError } = useGremioProfile();
  const updateAdminMutation = useUpdateGremioAdmin();

  const [searchTerm, setSearchTerm] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const { data: searchedUsers = [], isFetching: isSearching } = useSearchGremioUsers(
    searchTerm,
    true
  );

  const handleToggleActive = async () => {
    if (!gremio) return;
    setFeedback(null);
    try {
      const nextAtivo = !gremio.ativo;
      await updateAdminMutation.mutateAsync({ ativo: nextAtivo });
      setFeedback({
        type: 'success',
        text: nextAtivo
          ? 'Espaço do Grêmio ativado e visível para todos os estudantes.'
          : 'Espaço do Grêmio desativado (oculto para estudantes).',
      });
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? getErrorMessage(err.code) || err.message
          : 'Erro ao atualizar status do Grêmio.';
      setFeedback({ type: 'error', text: msg });
    }
  };

  const handleSetLeader = async (userId: string | null) => {
    setFeedback(null);
    try {
      await updateAdminMutation.mutateAsync({ liderPrincipalId: userId });
      setSearchTerm('');
      setFeedback({
        type: 'success',
        text: userId
          ? 'Responsável principal do Grêmio atualizado com sucesso.'
          : 'Responsável principal removido.',
      });
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? getErrorMessage(err.code) || err.message
          : 'Erro ao definir responsável do Grêmio.';
      setFeedback({ type: 'error', text: msg });
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="glass-card p-6 rounded-3xl h-36" />
        <div className="glass-card p-6 rounded-3xl h-48" />
      </div>
    );
  }

  if (isError || !gremio) {
    return (
      <div className="glass-card p-8 rounded-3xl text-center text-destructive font-bold text-sm">
        Não foi possível carregar as configurações do Grêmio Estudantil.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          className={`px-4 py-3 rounded-2xl text-xs font-semibold flex items-center justify-between gap-2 border ${
            feedback.type === 'success'
              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
              : 'bg-destructive/10 text-destructive border-destructive/20'
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Card de Status e Ativação */}
      <div className="glass-panel p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Award className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-extrabold text-foreground">{gremio.nome}</h2>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                  gremio.ativo
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                }`}
              >
                {gremio.ativo ? 'Ativo na Plataforma' : 'Oculto (Rascunho)'}
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-1 max-w-xl">
              Quando ativo, a aba do Grêmio aparece para todos os estudantes no Mural &amp; Comunidade. Desativar apenas oculta a aba — nenhum dado, cargo, membro ou comunicado é apagado.
            </p>
            <div className="flex flex-wrap items-center gap-4 mt-3 text-xs text-muted-foreground font-semibold">
              <span className="inline-flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-primary" />
                {gremio.cargos.length} cargos
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-primary" />
                {gremio.membros.length} membros
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => navigate('/app/mural?tab=gremio')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-foreground hover:border-primary/40 transition-colors cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Abrir Espaço</span>
          </button>

          {gremio.ativo && (
            <button
              type="button"
              onClick={() => navigate('/app/mural/gremio/painel')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-foreground hover:border-primary/40 transition-colors cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5 text-primary" />
              <span>Abrir Painel do Grêmio</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleToggleActive}
            disabled={updateAdminMutation.isPending}
            className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold shadow-md transition-all cursor-pointer disabled:opacity-50 ${
              gremio.ativo
                ? 'bg-slate-900 text-white dark:bg-slate-800 hover:opacity-90'
                : 'bg-primary text-white shadow-primary/20 hover:scale-105 active:scale-95'
            }`}
          >
            <Power className="w-3.5 h-3.5" />
            <span>{gremio.ativo ? 'Desativar Espaço' : 'Ativar Espaço'}</span>
          </button>
        </div>
      </div>

      {/* Nomeação do Responsável Principal */}
      <div className="glass-card p-6 rounded-3xl space-y-5">
        <div>
          <h3 className="text-base font-bold text-foreground">
            Responsável Principal (Presidente / Líder do Grêmio)
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            O estudante selecionado ganha acesso total ao Painel do Grêmio para criar cargos, adicionar membros e configurar a chapa.
          </p>
        </div>

        <div className="p-4 rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-background/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-medium">Responsável Atual</p>
              <p className="text-sm font-bold text-foreground">
                {gremio.liderPrincipalNome || 'Nenhum responsável definido'}
              </p>
            </div>
          </div>

          {gremio.liderPrincipalId && (
            <button
              type="button"
              onClick={() => handleSetLeader(null)}
              disabled={updateAdminMutation.isPending}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-muted-foreground hover:text-destructive transition-colors self-start sm:self-center cursor-pointer"
            >
              <UserMinus className="w-3.5 h-3.5" />
              <span>Remover Responsável</span>
            </button>
          )}
        </div>

        <div className="space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar estudante por nome para nomear como responsável (mín. 2 letras)..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-background/70 border border-slate-200 dark:border-slate-800 text-xs sm:text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>

          {isSearching && (
            <p className="text-xs text-muted-foreground">Buscando estudantes...</p>
          )}

          {searchedUsers.length > 0 && (
            <div className="rounded-2xl border border-slate-200/70 dark:border-slate-800 divide-y divide-slate-200/50 dark:divide-slate-800 overflow-hidden">
              {searchedUsers.map((u) => (
                <div
                  key={u.id}
                  className="px-4 py-3 flex items-center justify-between gap-3 bg-background/40 hover:bg-slate-100/70 dark:hover:bg-slate-800/50 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-foreground truncate">{u.nome}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {u.turmaNome || 'Sem turma vinculada'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSetLeader(u.id)}
                    disabled={updateAdminMutation.isPending}
                    className="px-3.5 py-1.5 rounded-xl bg-primary text-white text-xs font-bold shadow-sm shadow-primary/20 hover:opacity-90 shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    Nomear
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
