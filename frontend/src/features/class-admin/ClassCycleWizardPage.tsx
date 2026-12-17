import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, CheckCircle2, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/features/auth/contexts/AuthContext';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { SaveActionFooter, SaveFeedbackStatus } from '@/components/ui/SaveActionFooter';
import { ApiError } from '@/utils/apiError';
import { getErrorMessage } from '@/utils/errorMessages';
import { CURSOS_DISPONIVEIS, buildOfficialClassName } from '@/constants/classOptions';
import { classCycleApi } from './api/classCycleApi';
import { useExecuteClassCycle } from './hooks/useClassCycle';
import { CycleIdentityStep, CycleIdentityValues } from './components/cycle/CycleIdentityStep';
import {
  buildBrtCutoffIso,
  CycleCleanupStep,
  CycleCleanupValues,
} from './components/cycle/CycleCleanupStep';
import {
  CycleLeadershipStep,
  CycleLeadershipValues,
} from './components/cycle/CycleLeadershipStep';

const STEPS = [
  { id: 1, title: 'Identidade' },
  { id: 2, title: 'Limpeza' },
  { id: 3, title: 'Liderança' },
] as const;

export function ClassCycleWizardPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const turmaIdParam = searchParams.get('turmaId') || undefined;

  const { user, session } = useAuth();
  const token = session?.access_token;
  const isGlobalAdminView = user?.role === 'ADMIN' && !!turmaIdParam;

  const { data: classResponse, isLoading: isLoadingClass } = useQuery({
    queryKey: ['admin-class-details', turmaIdParam],
    queryFn: () => classCycleApi.getAdminClassDetails(token!, turmaIdParam!),
    enabled: !!token && isGlobalAdminView,
    staleTime: 1000 * 60,
  });

  const targetTurma = isGlobalAdminView ? classResponse?.data : user?.turma;
  const backUrl = turmaIdParam
    ? `/app/painel-turma?turmaId=${turmaIdParam}`
    : '/app/painel-turma';

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveFeedbackStatus>('idle');
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const [identity, setIdentity] = useState<CycleIdentityValues>(() => ({
    ano: targetTurma?.ano || '1º',
    curso: targetTurma?.curso || CURSOS_DISPONIVEIS[0],
    cicloLetivo: targetTurma?.cicloLetivo || String(new Date().getFullYear() + 1),
    turno: targetTurma?.turno || 'Manhã',
    localSala: targetTurma?.localSala || '',
  }));

  const hasLocalSubgroupDivision =
    user?.subgrupoTurma === 'TURMA_A' || user?.subgrupoTurma === 'TURMA_B';

  const [cleanup, setCleanup] = useState<CycleCleanupValues>(() => ({
    arquivarEventos: false,
    dataCorteYmd: new Date().toISOString().slice(0, 10),
    removerLinkIds: [],
    pedirReconfirmacaoSubgrupo: hasLocalSubgroupDivision,
    gerarNovoCodigo: false,
  }));

  const [leadership, setLeadership] = useState<CycleLeadershipValues>({
    modoLideranca: 'continuar',
    novoLiderId: null,
  });

  // Sincroniza quando os detalhes da turma carregam no modo supervisão admin
  const [hydratedId, setHydratedId] = useState<string | null>(null);
  useEffect(() => {
    if (targetTurma?.id && hydratedId !== targetTurma.id) {
      setIdentity({
        ano: targetTurma.ano || '1º',
        curso: targetTurma.curso || CURSOS_DISPONIVEIS[0],
        cicloLetivo: targetTurma.cicloLetivo || String(new Date().getFullYear() + 1),
        turno: targetTurma.turno || 'Manhã',
        localSala: targetTurma.localSala || '',
      });
      setHydratedId(targetTurma.id);
    }
  }, [targetTurma, hydratedId]);

  const generatedNomeOficial = useMemo(
    () => buildOfficialClassName(identity.ano, identity.curso, identity.turno),
    [identity.ano, identity.curso, identity.turno]
  );

  const isDirty = useMemo(() => {
    if (!targetTurma) return false;
    return (
      identity.ano !== (targetTurma.ano || '1º') ||
      identity.curso.trim() !== (targetTurma.curso || '').trim() ||
      identity.cicloLetivo.trim() !== (targetTurma.cicloLetivo || '2026').trim() ||
      identity.turno !== (targetTurma.turno || 'Manhã') ||
      identity.localSala.trim() !== (targetTurma.localSala || '').trim() ||
      cleanup.arquivarEventos ||
      cleanup.removerLinkIds.length > 0 ||
      cleanup.pedirReconfirmacaoSubgrupo !== hasLocalSubgroupDivision ||
      cleanup.gerarNovoCodigo ||
      leadership.modoLideranca !== 'continuar'
    );
  }, [targetTurma, identity, cleanup, leadership, hasLocalSubgroupDivision]);

  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  const isTransferByNonAdmin =
    leadership.modoLideranca === 'transferir' && user?.role !== 'ADMIN';

  const executeMutation = useExecuteClassCycle({
    skipMeInvalidation: isTransferByNonAdmin,
  });

  const handleBack = () => {
    if (isDirty && !executeMutation.isPending) {
      setShowLeaveConfirm(true);
      return;
    }
    navigate(backUrl);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveStatus('idle');
    setFeedbackMsg(null);

    if (generatedNomeOficial.trim().length < 3) {
      const msg = 'Selecione ano, curso e turno válidos para compor o nome da turma.';
      setSaveStatus('error');
      setFeedbackMsg(msg);
      toast.error(msg);
      setStep(1);
      return;
    }

    if (leadership.modoLideranca === 'transferir' && !leadership.novoLiderId) {
      const msg = 'Selecione o membro que assumirá a liderança da turma.';
      setSaveStatus('error');
      setFeedbackMsg(msg);
      toast.error(msg);
      return;
    }

    const dataCorteIso = cleanup.arquivarEventos
      ? buildBrtCutoffIso(cleanup.dataCorteYmd) ?? null
      : null;

    try {
      const res = await executeMutation.mutateAsync({
        turmaId: turmaIdParam,
        nomeOficial: generatedNomeOficial.trim(),
        ano: identity.ano,
        curso: identity.curso.trim(),
        cicloLetivo: identity.cicloLetivo.trim(),
        turno: identity.turno,
        localSala: identity.localSala.trim() || null,
        dataCorteArquivamento: dataCorteIso,
        removerLinkIds: cleanup.removerLinkIds,
        pedirReconfirmacaoSubgrupo: cleanup.pedirReconfirmacaoSubgrupo,
        gerarNovoCodigo: cleanup.gerarNovoCodigo,
        modoLideranca: leadership.modoLideranca,
        novoLiderId: leadership.novoLiderId,
      });

      const summary = `Virada para ${res.data.cicloLetivo} concluída (${res.data.eventosArquivados} eventos arquivados).`;
      toast.success(summary);

      if (isTransferByNonAdmin) {
        navigate('/app/minha-turma', { replace: true });
        window.setTimeout(() => {
          void queryClient.invalidateQueries({ queryKey: ['me'] });
        }, 150);
        return;
      }

      setSaveStatus('success');
      setFeedbackMsg(summary);
      navigate(backUrl, { replace: true });
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? getErrorMessage(err.code, err.message)
          : 'Erro ao executar a virada de ciclo.';
      setSaveStatus('error');
      setFeedbackMsg(msg);
      toast.error(msg);
    }
  };

  if (isGlobalAdminView && isLoadingClass) {
    return (
      <div className="max-w-3xl space-y-4 animate-pulse">
        <div className="h-10 w-64 rounded-xl bg-slate-200 dark:bg-slate-800" />
        <div className="glass-card p-6 h-72" />
      </div>
    );
  }

  if (targetTurma?.statusCiclo === 'arquivada') {
    return (
      <div className="max-w-3xl space-y-4">
        <button
          type="button"
          onClick={() => navigate(backUrl)}
          className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-primary cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Voltar ao Painel da Turma</span>
        </button>
        <div className="glass-card p-6 space-y-2">
          <h1 className="text-lg font-extrabold text-slate-900 dark:text-white">
            Turma arquivada (somente leitura)
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Esta turma foi encerrada e não pode passar por virada de ciclo enquanto estiver arquivada.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl space-y-6 animate-in fade-in duration-200">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleBack}
            className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
            aria-label="Voltar ao Painel da Turma"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <RefreshCw className="w-5 h-5 text-primary shrink-0" />
              <span>Assistente de Virada de Ciclo</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              {targetTurma?.nomeOficial || 'Turma'} • Transição segura em 3 passos
            </p>
          </div>
        </div>
      </div>

      {/* Stepper */}
      <div className="glass-panel p-2 rounded-2xl grid grid-cols-3 gap-1.5">
        {STEPS.map((s) => {
          const active = step === s.id;
          const completed = step > s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setStep(s.id)}
              className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors duration-200 cursor-pointer ${
                active
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : completed
                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/80'
              }`}
            >
              {completed ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> : <span>{s.id}.</span>}
              <span className="truncate">{s.title}</span>
            </button>
          );
        })}
      </div>

      <form onSubmit={handleSubmit} className="glass-card p-6 space-y-6">
        {step === 1 && <CycleIdentityStep values={identity} onChange={setIdentity} />}
        {step === 2 && (
          <CycleCleanupStep
            turmaId={targetTurma?.id}
            codigoConviteAtual={targetTurma?.codigoConvite}
            values={cleanup}
            onChange={setCleanup}
          />
        )}
        {step === 3 && (
          <CycleLeadershipStep
            turmaId={targetTurma?.id}
            values={leadership}
            onChange={setLeadership}
          />
        )}

        {step < 3 ? (
          <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => (step === 1 ? handleBack() : setStep(1))}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {step === 1 ? 'Cancelar' : 'Voltar'}
            </button>
            <button
              type="button"
              onClick={() => setStep(step === 1 ? 2 : 3)}
              className="px-5 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold inline-flex items-center gap-2 shadow-sm cursor-pointer"
            >
              <span>Próximo passo</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex justify-start">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                &larr; Voltar para Limpeza
              </button>
            </div>
            <SaveActionFooter
              isDirty={true}
              isSaving={executeMutation.isPending}
              status={saveStatus}
              feedbackMessage={feedbackMsg}
              submitLabel="Concluir Virada de Ciclo"
              savingLabel="Executando virada..."
              dirtyHint="Revise os dados e conclua a virada"
            />
          </div>
        )}
      </form>

      <ConfirmModal
        isOpen={showLeaveConfirm}
        title="Sair sem concluir a virada?"
        message="Você alterou configurações do próximo ciclo. Se sair agora, essas escolhas não serão aplicadas."
        confirmText="Sair mesmo assim"
        cancelText="Continuar editando"
        onConfirm={() => {
          setShowLeaveConfirm(false);
          navigate(backUrl);
        }}
        onCancel={() => setShowLeaveConfirm(false)}
      />
    </div>
  );
}
