import { Activity, BellRing, CheckSquare, Users } from 'lucide-react';
import type { AdminStatsResumoDTO } from '@shared/types';
import { formatPercent } from './statsUtils';

interface StatsKpiCardsProps {
  resumo: AdminStatsResumoDTO;
}

/**
 * 4 cards principais seguindo o padrão KPI 5 elementos do STYLEGUIDE.md:
 * título, número principal, base/denominador, janela temporal explícita e legenda curta.
 */
export function StatsKpiCards({ resumo }: StatsKpiCardsProps) {
  const activeRate7d = formatPercent(resumo.ativos7d, resumo.vinculadosTurma);
  const checklistRate = formatPercent(resumo.usuariosUsandoChecklist, resumo.vinculadosTurma);
  const pushRate = formatPercent(resumo.usuariosComPush, resumo.vinculadosTurma);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {/* KPI 1: Base de Usuários */}
      <div className="glass-card p-5 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Base de Usuários
            </span>
            <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500">
              histórico total
            </span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Users className="w-4 h-4" />
          </div>
        </div>

        <div className="flex items-baseline gap-2 flex-wrap">
          <p className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">
            {resumo.totalUsuarios}
          </p>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 whitespace-nowrap">
            {resumo.vinculadosTurma} em turma
          </span>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium leading-relaxed">
          {resumo.comOnboarding} com onboarding concluído em{' '}
          <span className="whitespace-nowrap">
            {resumo.totalTurmas} {resumo.totalTurmas === 1 ? 'turma' : 'turmas'}
          </span>
          .
        </p>
      </div>

      {/* KPI 2: Retenção Ativa */}
      <div className="glass-card p-5 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Retenção Ativa
            </span>
            <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500">
              últimos 7 dias (cumulativa)
            </span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Activity className="w-4 h-4" />
          </div>
        </div>

        <div className="flex items-baseline gap-2 flex-wrap">
          <p className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">
            {resumo.ativos7d}
          </p>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 whitespace-nowrap">
            {activeRate7d}% de {resumo.vinculadosTurma} em turma
          </span>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium leading-relaxed">
          Janelas cumulativas: 24h:{' '}
          <strong className="text-slate-700 dark:text-slate-200">{resumo.ativos24h}</strong> • 72h:{' '}
          <strong className="text-slate-700 dark:text-slate-200">{resumo.ativos72h}</strong> • 30d:{' '}
          <strong className="text-slate-700 dark:text-slate-200">
            {resumo.ativos30d ?? '—'}
          </strong>
        </p>
      </div>

      {/* KPI 3: Engajamento Checklist */}
      <div className="glass-card p-5 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Checklist Escolar
            </span>
            <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500">
              histórico total
            </span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <CheckSquare className="w-4 h-4" />
          </div>
        </div>

        <div className="flex items-baseline gap-2 flex-wrap">
          <p className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">
            {resumo.usuariosUsandoChecklist}
          </p>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300 whitespace-nowrap">
            {checklistRate}% de {resumo.vinculadosTurma} em turma
          </span>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium leading-relaxed">
          Alunos que já marcaram tarefas, somando{' '}
          <strong className="text-slate-700 dark:text-slate-200">{resumo.totalChecks}</strong>{' '}
          {resumo.totalChecks === 1 ? 'conclusão acumulada' : 'conclusões acumuladas'}.
        </p>
      </div>

      {/* KPI 4: Push & PWA */}
      <div className="glass-card p-5 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Push &amp; PWA
            </span>
            <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500">
              inscrições ativas
            </span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
            <BellRing className="w-4 h-4" />
          </div>
        </div>

        <div className="flex items-baseline gap-2 flex-wrap">
          <p className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">
            {resumo.usuariosComPush}
          </p>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-700 dark:bg-purple-500/15 dark:text-purple-300 whitespace-nowrap">
            {pushRate}% de {resumo.vinculadosTurma} em turma
          </span>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium leading-relaxed">
          Alunos únicos em{' '}
          <span className="whitespace-nowrap font-semibold text-slate-700 dark:text-slate-200">
            {resumo.dispositivosPush} {resumo.dispositivosPush === 1 ? 'aparelho' : 'aparelhos'}
          </span>
          . App PWA instalado:{' '}
          <strong className="text-slate-700 dark:text-slate-200">
            {resumo.usuariosPwaInstalado}
          </strong>{' '}
          {resumo.usuariosPwaInstalado === 1 ? 'aluno' : 'alunos'}.
        </p>
      </div>
    </div>
  );
}
