import { useMemo, useState } from 'react';
import { AlertCircle, BarChart3, FileText, RefreshCw } from 'lucide-react';
import { useActiveClasses } from '../hooks/useActiveClasses';
import { useAdminGrowth, useAdminStats } from '../hooks/useAdminStats';
import { InstitutionalReportModal } from './InstitutionalReportModal';
import { StatsAdoptionFunnel } from './stats/StatsAdoptionFunnel';
import { StatsAttentionAlerts } from './stats/StatsAttentionAlerts';
import { StatsClassComparison } from './stats/StatsClassComparison';
import { StatsDistributionCards } from './stats/StatsDistributionCards';
import { StatsGrowthSection } from './stats/StatsGrowthSection';
import { StatsKpiCards } from './stats/StatsKpiCards';
import { GrowthPeriodDays, PERIOD_OPTIONS } from './stats/statsUtils';
import { ApiError } from '@/utils/apiError';
import { getErrorMessage } from '@/utils/errorMessages';

function StatsSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="glass-card p-5 h-32" />
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={`stat-sk-${idx}`} className="glass-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="h-4 w-28 rounded-lg bg-slate-200 dark:bg-slate-800" />
              <div className="w-9 h-9 rounded-xl bg-slate-200 dark:bg-slate-800" />
            </div>
            <div className="h-8 w-20 rounded-xl bg-slate-200 dark:bg-slate-800" />
            <div className="h-3.5 w-full rounded-lg bg-slate-200/80 dark:bg-slate-800/70" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {Array.from({ length: 2 }).map((_, idx) => (
          <div key={`dist-sk-${idx}`} className="glass-card p-6 h-48" />
        ))}
      </div>
      <div className="glass-card p-6 h-56" />
    </div>
  );
}

/**
 * Painel analítico detalhado do Administrador Geral (sem PII).
 * Orquestra escopo (global ou por turma), funil de adoção, alertas, KPIs,
 * distribuições, comparativo por turma e crescimento no período.
 */
export function AdminStatsSection() {
  const [selectedTurmaId, setSelectedTurmaId] = useState<string>('');
  const [periodDays, setPeriodDays] = useState<GrowthPeriodDays>(30);
  const [rangeAnchorMs, setRangeAnchorMs] = useState<number>(() => Date.now());
  const [isReportOpen, setIsReportOpen] = useState(false);

  const dateRange = useMemo(() => {
    const end = new Date(rangeAnchorMs);
    const start = new Date(rangeAnchorMs - periodDays * 24 * 60 * 60 * 1000);
    return {
      startDate: start.toISOString(),
      endDate: end.toISOString(),
    };
  }, [periodDays, rangeAnchorMs]);

  const {
    data: statsResponse,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useAdminStats(selectedTurmaId || undefined);

  const {
    data: growthResponse,
    isLoading: isLoadingGrowth,
    isFetching: isFetchingGrowth,
    isError: isErrorGrowth,
    refetch: refetchGrowth,
  } = useAdminGrowth({
    startDate: dateRange.startDate,
    endDate: dateRange.endDate,
    turmaId: selectedTurmaId || undefined,
  });

  const { data: activeClassesResponse } = useActiveClasses(1, 50);

  const stats = statsResponse?.data;
  const growth = growthResponse?.data;
  const activeClasses = activeClassesResponse?.data ?? [];
  const isFilteredByClass = Boolean(selectedTurmaId);

  const selectedPeriodLabel =
    PERIOD_OPTIONS.find((p) => p.days === periodDays)?.label ?? `Últimos ${periodDays} dias`;
  const selectedTurmaLabel = selectedTurmaId
    ? activeClasses.find((c) => c.id === selectedTurmaId)?.nomeOficial || 'Turma selecionada'
    : 'Todas as Turmas (Global)';

  const errorMessage = isError
    ? error instanceof ApiError
      ? getErrorMessage(error.code, error.message)
      : 'Não foi possível carregar as estatísticas da plataforma.'
    : null;

  const resumo = stats?.resumo;
  const porTurma = stats?.porTurma ?? [];

  const handleRefresh = () => {
    setRangeAnchorMs(Date.now());
    void refetch();
    void refetchGrowth();
  };

  return (
    <section className="space-y-6">
      {/* Cabeçalho e Ações */}
      <div className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                Estatísticas da Plataforma
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Métricas agregadas de adoção, retenção, PWA e engajamento sem dados pessoais.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isFetching || isFetchingGrowth}
              className="px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors duration-200 active:scale-95 disabled:opacity-60 cursor-pointer shadow-xs"
            >
              <RefreshCw
                className={`w-4 h-4 text-primary ${
                  isFetching || isFetchingGrowth ? 'animate-spin' : ''
                }`}
              />
              <span>Atualizar</span>
            </button>

            <button
              type="button"
              onClick={() => setIsReportOpen(true)}
              disabled={!stats}
              className="px-4 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors duration-200 active:scale-95 disabled:opacity-50 cursor-pointer shadow-sm shadow-primary/20"
            >
              <FileText className="w-4 h-4" />
              <span>Gerar Relatório</span>
            </button>
          </div>
        </div>

        {/* Barra de Escopo */}
        <div className="glass-panel p-3 rounded-2xl flex flex-col lg:flex-row lg:items-center gap-2.5 lg:gap-3">
          <label
            htmlFor="stats-scope-select"
            className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1 shrink-0"
          >
            Escopo da análise:
          </label>
          <select
            id="stats-scope-select"
            value={selectedTurmaId}
            onChange={(e) => setSelectedTurmaId(e.target.value)}
            className="min-w-0 w-full flex-1 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 [color-scheme:light] dark:[color-scheme:dark] outline-none focus:ring-2 focus:ring-primary shadow-xs cursor-pointer"
          >
            <option value="">Todas as Turmas (Global)</option>
            {activeClasses.map((turma) => (
              <option key={turma.id} value={turma.id}>
                {turma.nomeOficial} ({turma.turno})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Conteúdo */}
      {isLoading ? (
        <StatsSkeleton />
      ) : isError || !resumo ? (
        <div className="glass-card p-8 text-center flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center">
            <AlertCircle className="w-6 h-6" />
          </div>
          <p className="text-sm font-bold text-rose-600 dark:text-rose-400">
            {errorMessage || 'Erro ao carregar métricas.'}
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary/90 transition-colors cursor-pointer"
          >
            Tentar novamente
          </button>
        </div>
      ) : (
        <>
          <StatsAdoptionFunnel resumo={resumo} isFilteredByClass={isFilteredByClass} />
          <StatsAttentionAlerts
            resumo={resumo}
            porTurma={porTurma}
            isFilteredByClass={isFilteredByClass}
          />
          <StatsKpiCards resumo={resumo} />
          <StatsDistributionCards resumo={resumo} />
          <StatsClassComparison porTurma={porTurma} />
          <StatsGrowthSection
            growth={growth}
            isLoading={isLoadingGrowth}
            isError={isErrorGrowth}
            periodDays={periodDays}
            selectedPeriodLabel={selectedPeriodLabel}
            isFilteredByClass={isFilteredByClass}
            onChangePeriod={(days) => {
              setPeriodDays(days);
              setRangeAnchorMs(Date.now());
            }}
            onRetry={() => void refetchGrowth()}
          />
        </>
      )}

      <InstitutionalReportModal
        isOpen={isReportOpen}
        onClose={() => setIsReportOpen(false)}
        stats={stats}
        growth={growth}
        periodLabel={selectedPeriodLabel}
        turmaLabel={selectedTurmaLabel}
      />
    </section>
  );
}
