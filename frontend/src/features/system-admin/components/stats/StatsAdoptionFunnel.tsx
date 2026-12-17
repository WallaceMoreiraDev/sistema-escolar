import { ArrowRight, Filter } from 'lucide-react';
import type { AdminStatsResumoDTO } from '@shared/types';
import { formatPercent } from './statsUtils';

interface StatsAdoptionFunnelProps {
  resumo: AdminStatsResumoDTO;
  isFilteredByClass: boolean;
}

interface FunnelStep {
  key: string;
  label: string;
  value: number;
  pct: number;
  hint: string;
}

/**
 * Funil visual de adoção (Global: aquisição completa; Turma: engajamento da turma).
 */
export function StatsAdoptionFunnel({ resumo, isFilteredByClass }: StatsAdoptionFunnelProps) {
  const baseGlobal = resumo.totalUsuarios;
  const baseTurma = resumo.vinculadosTurma;

  const steps: FunnelStep[] = isFilteredByClass
    ? [
        {
          key: 'alunos',
          label: 'Alunos na turma',
          value: resumo.vinculadosTurma,
          pct: 100,
          hint: 'Base da turma',
        },
        {
          key: 'push',
          label: 'Com Push ativo',
          value: resumo.usuariosComPush,
          pct: formatPercent(resumo.usuariosComPush, baseTurma),
          hint: 'Recebem alertas',
        },
        {
          key: 'ativos7d',
          label: 'Ativos (7d)',
          value: resumo.ativos7d,
          pct: formatPercent(resumo.ativos7d, baseTurma),
          hint: 'Sessão recente',
        },
        {
          key: 'checklist',
          label: 'Usando checklist',
          value: resumo.usuariosUsandoChecklist,
          pct: formatPercent(resumo.usuariosUsandoChecklist, baseTurma),
          hint: 'Concluíram tarefas',
        },
      ]
    : [
        {
          key: 'contas',
          label: 'Contas criadas',
          value: resumo.totalUsuarios,
          pct: 100,
          hint: 'Total cadastrado',
        },
        {
          key: 'onboarding',
          label: 'Onboarding concluído',
          value: resumo.comOnboarding,
          pct: formatPercent(resumo.comOnboarding, baseGlobal),
          hint: 'Perfil configurado',
        },
        {
          key: 'turma',
          label: 'Em uma turma',
          value: resumo.vinculadosTurma,
          pct: formatPercent(resumo.vinculadosTurma, baseGlobal),
          hint: 'Enturmados',
        },
        {
          key: 'push',
          label: 'Com Push ativo',
          value: resumo.usuariosComPush,
          pct: formatPercent(resumo.usuariosComPush, baseTurma),
          hint: '% dos em turma',
        },
        {
          key: 'ativos7d',
          label: 'Ativos (7d)',
          value: resumo.ativos7d,
          pct: formatPercent(resumo.ativos7d, baseTurma),
          hint: '% dos em turma',
        },
      ];

  return (
    <div className="glass-card p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Filter className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              {isFilteredByClass ? 'Funil de Engajamento da Turma' : 'Funil de Adoção da Plataforma'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isFilteredByClass
                ? 'Acompanhamento de alertas, acesso recente e checklist entre os alunos da turma.'
                : 'Jornada do aluno desde o cadastro até o uso recorrente e notificações.'}
            </p>
          </div>
        </div>
      </div>

      <div
        className={`grid grid-cols-2 gap-2.5 ${
          isFilteredByClass ? 'sm:grid-cols-4' : 'sm:grid-cols-3 xl:grid-cols-5'
        }`}
      >
        {steps.map((step, index) => (
          <div
            key={step.key}
            className="relative p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 flex flex-col justify-between gap-1.5"
          >
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 leading-tight">
                {step.label}
              </span>
              {index < steps.length - 1 && (
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 hidden xl:block shrink-0" />
              )}
            </div>

            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                {step.value}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary/10 text-primary whitespace-nowrap">
                {step.pct}%
              </span>
            </div>

            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
              {step.hint}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
