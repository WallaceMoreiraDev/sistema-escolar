import { useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  BarChart3,
  BellRing,
  CheckSquare,
  FileText,
  GraduationCap,
  Layers,
  RefreshCw,
  Smartphone,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useActiveClasses } from '../hooks/useActiveClasses';
import { useAdminGrowth, useAdminStats } from '../hooks/useAdminStats';
import { InstitutionalReportModal } from './InstitutionalReportModal';
import { ApiError } from '@/utils/apiError';
import { getErrorMessage } from '@/utils/errorMessages';

type GrowthPeriodDays = 7 | 30 | 90 | 365;

const PERIOD_OPTIONS: Array<{ days: GrowthPeriodDays; label: string }> = [
  { days: 7, label: 'Últimos 7 dias' },
  { days: 30, label: 'Últimos 30 dias' },
  { days: 90, label: 'Últimos 90 dias' },
  { days: 365, label: 'Último ano (365d)' },
];

function formatPercent(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(100, Math.round((part / total) * 100));
}

function StatsSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      {/* 4 cards principais */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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

      {/* 2 cards secundários */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {Array.from({ length: 2 }).map((_, idx) => (
          <div key={`dist-sk-${idx}`} className="glass-card p-6 space-y-4">
            <div className="h-5 w-48 rounded-lg bg-slate-200 dark:bg-slate-800" />
            <div className="space-y-3">
              <div className="h-6 w-full rounded-xl bg-slate-200/80 dark:bg-slate-800/70" />
              <div className="h-6 w-full rounded-xl bg-slate-200/80 dark:bg-slate-800/70" />
              <div className="h-6 w-full rounded-xl bg-slate-200/80 dark:bg-slate-800/70" />
            </div>
          </div>
        ))}
      </div>

      {/* Tabela comparativa */}
      <div className="glass-card p-6 space-y-4">
        <div className="h-5 w-44 rounded-lg bg-slate-200 dark:bg-slate-800" />
        <div className="h-12 w-full rounded-xl bg-slate-200/70 dark:bg-slate-800/60" />
        <div className="h-12 w-full rounded-xl bg-slate-200/70 dark:bg-slate-800/60" />
        <div className="h-12 w-full rounded-xl bg-slate-200/70 dark:bg-slate-800/60" />
      </div>
    </div>
  );
}

/**
 * Painel analítico detalhado do Administrador Geral (sem PII).
 * Apresenta base de usuários, retenção ativa, uso do checklist, adoção PWA/Push,
 * distribuição por plataforma/subgrupos e comparativo por turma.
 */
export function AdminStatsSection() {
  const [selectedTurmaId, setSelectedTurmaId] = useState<string>('');
  const [periodDays, setPeriodDays] = useState<GrowthPeriodDays>(30);
  const [isReportOpen, setIsReportOpen] = useState(false);

  const dateRange = useMemo(() => {
    const end = new Date();
    const start = new Date(end.getTime() - periodDays * 24 * 60 * 60 * 1000);
    return {
      startDate: start.toISOString(),
      endDate: end.toISOString(),
    };
  }, [periodDays]);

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

  const activeRate7d = resumo
    ? formatPercent(resumo.ativos7d, resumo.vinculadosTurma)
    : 0;

  const platformRows = resumo
    ? [
        {
          key: 'android',
          label: 'Android',
          value: resumo.porPlataforma.android,
          barClass: 'bg-emerald-500',
        },
        {
          key: 'ios',
          label: 'iOS (iPhone / iPad)',
          value: resumo.porPlataforma.ios,
          barClass: 'bg-sky-500',
        },
        {
          key: 'desktop',
          label: 'Desktop (Windows / macOS)',
          value: resumo.porPlataforma.desktop,
          barClass: 'bg-indigo-500',
        },
        {
          key: 'web',
          label: 'Web (Outros)',
          value: resumo.porPlataforma.web,
          barClass: 'bg-amber-500',
        },
      ]
    : [];

  const totalPlatformDevices = platformRows.reduce((acc, item) => acc + item.value, 0);

  const subgroupRows = resumo
    ? [
        {
          key: 'geral',
          label: 'Geral / Sem divisão',
          value: resumo.subgrupos.geral,
          barClass: 'bg-slate-500 dark:bg-slate-400',
        },
        {
          key: 'turmaA',
          label: 'Turma A',
          value: resumo.subgrupos.turmaA,
          barClass: 'bg-blue-500',
        },
        {
          key: 'turmaB',
          label: 'Turma B',
          value: resumo.subgrupos.turmaB,
          barClass: 'bg-purple-500',
        },
      ]
    : [];

  const totalSubgroupUsers = subgroupRows.reduce((acc, item) => acc + item.value, 0);

  return (
    <section className="space-y-6">
      {/* Cabeçalho e Ações */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
                Estatísticas da Plataforma
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Métricas agregadas de adoção, retenção, PWA e engajamento sem dados pessoais.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                void refetch();
                void refetchGrowth();
              }}
              disabled={isFetching || isFetchingGrowth}
              className="px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-60 cursor-pointer shadow-xs"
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
              className="px-4 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-50 cursor-pointer shadow-sm shadow-primary/20"
            >
              <FileText className="w-4 h-4" />
              <span>Gerar Relatório</span>
            </button>
          </div>
        </div>

        {/* Barra de Filtros dedicada */}
        <div className="glass-panel p-3 rounded-2xl grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label
              htmlFor="stats-scope-select"
              className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1"
            >
              Escopo da análise
            </label>
            <select
              id="stats-scope-select"
              value={selectedTurmaId}
              onChange={(e) => setSelectedTurmaId(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-primary shadow-xs"
            >
              <option value="">Todas as Turmas (Global)</option>
              {activeClasses.map((turma) => (
                <option key={turma.id} value={turma.id}>
                  {turma.nomeOficial} ({turma.turno})
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label
              htmlFor="stats-period-select"
              className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1"
            >
              Período de crescimento
            </label>
            <select
              id="stats-period-select"
              value={periodDays}
              onChange={(e) => setPeriodDays(Number(e.target.value) as GrowthPeriodDays)}
              className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-primary shadow-xs"
            >
              {PERIOD_OPTIONS.map((opt) => (
                <option key={opt.days} value={opt.days}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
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
          {/* 4 Cards Principais */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Card 1: Base de Usuários */}
            <div className="glass-card p-5 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Base de Usuários
                </span>
                <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <Users className="w-4 h-4" />
                </div>
              </div>
              <div>
                <p className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                  {resumo.totalUsuarios}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-1 leading-relaxed">
                  {resumo.comOnboarding} onboarding • {resumo.vinculadosTurma} em turma •{' '}
                  {resumo.totalTurmas} {resumo.totalTurmas === 1 ? 'turma' : 'turmas'}
                </p>
              </div>
            </div>

            {/* Card 2: Retenção Ativa */}
            <div className="glass-card p-5 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Retenção Ativa (7d)
                </span>
                <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Activity className="w-4 h-4" />
                </div>
              </div>
              <div>
                <div className="flex items-baseline gap-2">
                  <p className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                    {resumo.ativos7d}
                  </p>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                    {activeRate7d}% dos vinculados
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-1">
                  24h: <strong className="text-slate-700 dark:text-slate-200">{resumo.ativos24h}</strong> • 72h:{' '}
                  <strong className="text-slate-700 dark:text-slate-200">{resumo.ativos72h}</strong>
                </p>
              </div>
            </div>

            {/* Card 3: Engajamento Checklist */}
            <div className="glass-card p-5 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Engajamento Checklist
                </span>
                <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <CheckSquare className="w-4 h-4" />
                </div>
              </div>
              <div>
                <p className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                  {resumo.usuariosUsandoChecklist}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-1">
                  {resumo.usuariosUsandoChecklist === 1 ? 'aluno usando' : 'alunos usando'} •{' '}
                  <strong className="text-slate-700 dark:text-slate-200">{resumo.totalChecks}</strong>{' '}
                  {resumo.totalChecks === 1 ? 'conclusão' : 'conclusões'}
                </p>
              </div>
            </div>

            {/* Card 4: Mobile, PWA & Push */}
            <div className="glass-card p-5 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Mobile, PWA & Push
                </span>
                <div className="w-9 h-9 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
                  <BellRing className="w-4 h-4" />
                </div>
              </div>
              <div>
                <p className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                  {resumo.usuariosComPush}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-1 leading-relaxed">
                  com Push ({resumo.dispositivosPush}{' '}
                  {resumo.dispositivosPush === 1 ? 'aparelho' : 'aparelhos'}) •{' '}
                  <strong className="text-slate-700 dark:text-slate-200">
                    {resumo.usuariosPwaInstalado}
                  </strong>{' '}
                  em PWA instalado
                </p>
              </div>
            </div>
          </div>

          {/* 2 Cards Secundários de Distribuição */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Dispositivos Web Push por Plataforma */}
            <div className="glass-card p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <Smartphone className="w-4 h-4" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Dispositivos Web Push por Plataforma
                  </h3>
                </div>
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                  {totalPlatformDevices} {totalPlatformDevices === 1 ? 'dispositivo' : 'dispositivos'}
                </span>
              </div>

              <div className="space-y-3">
                {platformRows.map((row) => {
                  const pct = formatPercent(row.value, totalPlatformDevices);
                  return (
                    <div key={row.key} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="text-slate-700 dark:text-slate-200">{row.label}</span>
                        <span className="text-slate-500 dark:text-slate-400">
                          <strong className="text-slate-900 dark:text-white">{row.value}</strong> ({pct}%)
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${row.barClass}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Distribuição de Subgrupos */}
            <div className="glass-card p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                    <Layers className="w-4 h-4" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Distribuição de Subgrupos
                  </h3>
                </div>
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                  {totalSubgroupUsers} {totalSubgroupUsers === 1 ? 'aluno' : 'alunos'}
                </span>
              </div>

              <div className="space-y-3">
                {subgroupRows.map((row) => {
                  const pct = formatPercent(row.value, totalSubgroupUsers);
                  return (
                    <div key={row.key} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="text-slate-700 dark:text-slate-200">{row.label}</span>
                        <span className="text-slate-500 dark:text-slate-400">
                          <strong className="text-slate-900 dark:text-white">{row.value}</strong> ({pct}%)
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${row.barClass}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Comparativo por Turma */}
          <div className="glass-card overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <GraduationCap className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Comparativo por Turma
                </h3>
              </div>
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                {porTurma.length} {porTurma.length === 1 ? 'turma' : 'turmas'}
              </span>
            </div>

            {porTurma.length === 0 ? (
              <div className="p-8 text-center text-sm font-medium text-slate-500 dark:text-slate-400">
                Nenhuma turma encontrada para o filtro selecionado.
              </div>
            ) : (
              <>
                {/* Tabela Desktop */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 dark:bg-slate-900/50 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-xs">
                      <tr>
                        <th className="px-6 py-3.5">Turma</th>
                        <th className="px-4 py-3.5 text-center">Alunos</th>
                        <th className="px-4 py-3.5 text-center">Ativos 7d</th>
                        <th className="px-4 py-3.5 text-center">Checklist</th>
                        <th className="px-4 py-3.5 text-center">Push Ativo</th>
                        <th className="px-4 py-3.5 text-center">App Instalado</th>
                        <th className="px-4 py-3.5 text-center">Eventos (7d)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                      {porTurma.map((turma) => (
                        <tr
                          key={turma.turmaId}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                        >
                          <td className="px-6 py-4">
                            <p className="font-bold text-slate-900 dark:text-white leading-snug">
                              {turma.nomeOficial}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {turma.curso} • {turma.ano} • {turma.turno}
                            </p>
                          </td>
                          <td className="px-4 py-4 text-center font-bold text-slate-800 dark:text-slate-200">
                            {turma.totalAlunos}
                          </td>
                          <td className="px-4 py-4 text-center font-bold text-emerald-600 dark:text-emerald-400">
                            {turma.ativos7d}
                          </td>
                          <td className="px-4 py-4 text-center font-semibold text-slate-700 dark:text-slate-300">
                            {turma.usuariosUsandoChecklist}
                          </td>
                          <td className="px-4 py-4 text-center font-semibold text-slate-700 dark:text-slate-300">
                            {turma.usuariosComPush}
                          </td>
                          <td className="px-4 py-4 text-center font-semibold text-slate-700 dark:text-slate-300">
                            {turma.usuariosPwaInstalado}
                          </td>
                          <td className="px-4 py-4 text-center font-bold text-primary">
                            {turma.eventosCriados7d}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Cards Mobile */}
                <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800/60">
                  {porTurma.map((turma) => (
                    <div key={turma.turmaId} className="p-4 space-y-3">
                      <div>
                        <p className="font-bold text-slate-900 dark:text-white text-sm leading-snug">
                          {turma.nomeOficial}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {turma.curso} • {turma.ano} • {turma.turno}
                        </p>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                          <span className="block text-[10px] font-bold uppercase text-slate-400">
                            Alunos
                          </span>
                          <span className="text-sm font-black text-slate-900 dark:text-white">
                            {turma.totalAlunos}
                          </span>
                        </div>
                        <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                          <span className="block text-[10px] font-bold uppercase text-slate-400">
                            Ativos 7d
                          </span>
                          <span className="text-sm font-black text-emerald-600 dark:text-emerald-400">
                            {turma.ativos7d}
                          </span>
                        </div>
                        <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                          <span className="block text-[10px] font-bold uppercase text-slate-400">
                            Checklist
                          </span>
                          <span className="text-sm font-black text-slate-800 dark:text-slate-200">
                            {turma.usuariosUsandoChecklist}
                          </span>
                        </div>
                        <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                          <span className="block text-[10px] font-bold uppercase text-slate-400">
                            Push
                          </span>
                          <span className="text-sm font-black text-slate-800 dark:text-slate-200">
                            {turma.usuariosComPush}
                          </span>
                        </div>
                        <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                          <span className="block text-[10px] font-bold uppercase text-slate-400">
                            App PWA
                          </span>
                          <span className="text-sm font-black text-slate-800 dark:text-slate-200">
                            {turma.usuariosPwaInstalado}
                          </span>
                        </div>
                        <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                          <span className="block text-[10px] font-bold uppercase text-slate-400">
                            Ev. 7d
                          </span>
                          <span className="text-sm font-black text-primary">
                            {turma.eventosCriados7d}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Bloco de Crescimento no Período */}
          <div className="glass-card p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Crescimento e Movimentação ({selectedPeriodLabel})
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Evolução de cadastros, atividades criadas, conclusões e bloqueios no intervalo.
                  </p>
                </div>
              </div>
            </div>

            {isLoadingGrowth ? (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 animate-pulse">
                {Array.from({ length: 5 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-20 rounded-2xl bg-slate-200/70 dark:bg-slate-800/70"
                  />
                ))}
              </div>
            ) : isErrorGrowth ? (
              <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-700 dark:text-rose-300 font-medium flex items-center justify-between gap-3">
                <span>
                  Não foi possível carregar os dados de crescimento deste período (verifique se a migration e o backend foram publicados).
                </span>
                <button
                  type="button"
                  onClick={() => void refetchGrowth()}
                  className="px-3 py-1.5 rounded-xl bg-rose-600 text-white font-bold shrink-0 cursor-pointer"
                >
                  Tentar novamente
                </button>
              </div>
            ) : growth ? (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div className="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60">
                    <span className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400">
                      Novos Usuários
                    </span>
                    <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                      +{growth.totais.novosUsuarios}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60">
                    <span className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400">
                      Atividades
                    </span>
                    <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                      {growth.totais.novosEventos}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60">
                    <span className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400">
                      Conclusões
                    </span>
                    <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
                      {growth.totais.tarefasConcluidas}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60">
                    <span className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400">
                      Avisos Mural
                    </span>
                    <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                      {growth.totais.novosAvisosMural}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60">
                    <span className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400">
                      Bloqueios
                    </span>
                    <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">
                      {growth.totais.bloqueiosSeguranca}
                    </p>
                  </div>
                </div>

                {growth.serieDiaria.length > 0 && (() => {
                  const recentSlice = growth.serieDiaria.slice(-14);
                  const maxActivity = Math.max(
                    1,
                    ...recentSlice.map(
                      (p) => p.novosUsuarios + p.novosEventos + p.tarefasConcluidas
                    )
                  );
                  return (
                    <div className="pt-2">
                      <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-3">
                        Atividade diária recente (usuários + atividades + conclusões nos últimos {recentSlice.length} dias do período)
                      </p>
                      <div className="flex items-end gap-1.5 h-24">
                        {recentSlice.map((point) => {
                          const totalPoint =
                            point.novosUsuarios + point.novosEventos + point.tarefasConcluidas;
                          const heightPct = Math.max(
                            6,
                            Math.round((totalPoint / maxActivity) * 100)
                          );
                          const dayLabel = point.data.slice(5).split('-').reverse().join('/');
                          return (
                            <div
                              key={point.data}
                              className="flex-1 flex flex-col items-center gap-1 group"
                              title={`${dayLabel}: ${point.novosUsuarios} usuários, ${point.novosEventos} atividades, ${point.tarefasConcluidas} conclusões`}
                            >
                              <div className="w-full flex items-end justify-center h-16">
                                <div
                                  style={{ height: `${heightPct}%` }}
                                  className={`w-full max-w-[22px] rounded-t-md transition-all ${
                                    totalPoint > 0
                                      ? 'bg-primary/80 group-hover:bg-primary'
                                      : 'bg-slate-200 dark:bg-slate-800'
                                  }`}
                                />
                              </div>
                              <span className="text-[9px] font-semibold text-slate-400 hidden sm:block">
                                {dayLabel}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
              </>
            ) : null}
          </div>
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
