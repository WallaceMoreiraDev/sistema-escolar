import { GraduationCap } from 'lucide-react';
import type { AdminStatsTurmaDTO } from '@shared/types';
import { formatLastEventDate, formatValueWithPercent } from './statsUtils';

interface StatsClassComparisonProps {
  porTurma: AdminStatsTurmaDTO[];
}

/**
 * Comparativo por Turma com tabela em xl+ e cards abaixo de xl (evita esmagamento no iPad Mini).
 */
export function StatsClassComparison({ porTurma }: StatsClassComparisonProps) {
  return (
    <div className="glass-card overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <GraduationCap className="w-4 h-4" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
            Comparativo por Turma
          </h3>
        </div>
        <span className="text-xs font-bold text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
          {porTurma.length} {porTurma.length === 1 ? 'turma' : 'turmas'}
        </span>
      </div>

      {porTurma.length === 0 ? (
        <div className="p-8 text-center text-sm font-medium text-slate-500 dark:text-slate-400">
          Nenhuma turma encontrada para o filtro selecionado.
        </div>
      ) : (
        <>
          {/* Tabela Desktop (xl+) */}
          <div className="hidden xl:block overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-900/50 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-xs">
                <tr>
                  <th className="px-6 py-3.5">Turma</th>
                  <th className="px-3 py-3.5 text-center">Alunos</th>
                  <th className="px-3 py-3.5 text-center">Ativos 7d</th>
                  <th className="px-3 py-3.5 text-center">Checklist</th>
                  <th className="px-3 py-3.5 text-center">Push Ativo</th>
                  <th className="px-3 py-3.5 text-center">App PWA</th>
                  <th className="px-3 py-3.5 text-center">Eventos (7d)</th>
                  <th className="px-4 py-3.5 text-center">Último evento</th>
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
                    <td className="px-3 py-4 text-center font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {turma.totalAlunos}
                    </td>
                    <td className="px-3 py-4 text-center font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                      {formatValueWithPercent(turma.ativos7d, turma.totalAlunos)}
                    </td>
                    <td className="px-3 py-4 text-center font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {formatValueWithPercent(turma.usuariosUsandoChecklist, turma.totalAlunos)}
                    </td>
                    <td className="px-3 py-4 text-center font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {formatValueWithPercent(turma.usuariosComPush, turma.totalAlunos)}
                    </td>
                    <td className="px-3 py-4 text-center font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {formatValueWithPercent(turma.usuariosPwaInstalado, turma.totalAlunos)}
                    </td>
                    <td className="px-3 py-4 text-center font-bold text-primary whitespace-nowrap">
                      {turma.eventosCriados7d}
                    </td>
                    <td className="px-4 py-4 text-center text-xs font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatLastEventDate(turma.ultimoEventoEm)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Cards (< xl, inclui iPad Mini 768px e tablets) */}
          <div className="xl:hidden divide-y divide-slate-100 dark:divide-slate-800/60">
            {porTurma.map((turma) => (
              <div key={turma.turmaId} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 dark:text-white text-sm leading-snug">
                      {turma.nomeOficial}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {turma.curso} • {turma.ano} • {turma.turno}
                    </p>
                  </div>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                    Últ. evento: {formatLastEventDate(turma.ultimoEventoEm)}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-center">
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
                    <span className="text-sm font-black text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                      {formatValueWithPercent(turma.ativos7d, turma.totalAlunos)}
                    </span>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                    <span className="block text-[10px] font-bold uppercase text-slate-400">
                      Checklist
                    </span>
                    <span className="text-sm font-black text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {formatValueWithPercent(turma.usuariosUsandoChecklist, turma.totalAlunos)}
                    </span>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                    <span className="block text-[10px] font-bold uppercase text-slate-400">
                      Push Ativo
                    </span>
                    <span className="text-sm font-black text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {formatValueWithPercent(turma.usuariosComPush, turma.totalAlunos)}
                    </span>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                    <span className="block text-[10px] font-bold uppercase text-slate-400">
                      App PWA
                    </span>
                    <span className="text-sm font-black text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {formatValueWithPercent(turma.usuariosPwaInstalado, turma.totalAlunos)}
                    </span>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                    <span className="block text-[10px] font-bold uppercase text-slate-400">
                      Eventos 7d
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
  );
}
