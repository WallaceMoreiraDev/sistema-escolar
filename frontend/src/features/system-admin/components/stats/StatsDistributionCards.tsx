import { Layers, Smartphone } from 'lucide-react';
import type { AdminStatsResumoDTO } from '@shared/types';
import { formatPercent } from './statsUtils';

interface StatsDistributionCardsProps {
  resumo: AdminStatsResumoDTO;
}

/**
 * Cards secundários de distribuição: Aparelhos Web Push por Plataforma e Subgrupos de Turma.
 */
export function StatsDistributionCards({ resumo }: StatsDistributionCardsProps) {
  const platformRows = [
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
  ];

  const totalPlatformDevices = platformRows.reduce((acc, item) => acc + item.value, 0);

  const subgroupRows = [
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
  ];

  const totalSubgroupUsers = subgroupRows.reduce((acc, item) => acc + item.value, 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Dispositivos Web Push por Plataforma */}
      <div className="glass-card p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Smartphone className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                Aparelhos Push por Plataforma
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Inscrições ativas por aparelho (um aluno pode ter mais de um).
              </p>
            </div>
          </div>
          <span className="text-xs font-bold text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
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
                  <span className="text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    <strong className="text-slate-900 dark:text-white">{row.value}</strong> ({pct}%)
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${row.barClass}`}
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
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Layers className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                Distribuição de Subgrupos
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Considera apenas alunos vinculados a uma turma.
              </p>
            </div>
          </div>
          <span className="text-xs font-bold text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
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
                  <span className="text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    <strong className="text-slate-900 dark:text-white">{row.value}</strong> ({pct}%)
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${row.barClass}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
