import { Info } from 'lucide-react';
import type { AdminStatsResumoDTO, AdminStatsTurmaDTO } from '@shared/types';
import { formatPercent } from './statsUtils';

interface StatsAttentionAlertsProps {
  resumo: AdminStatsResumoDTO;
  porTurma: AdminStatsTurmaDTO[];
  isFilteredByClass: boolean;
}

/**
 * Faixa compacta e informativa com pontos reais de atenção baseados nos números atuais.
 */
export function StatsAttentionAlerts({
  resumo,
  porTurma,
  isFilteredByClass,
}: StatsAttentionAlertsProps) {
  const alerts: string[] = [];

  const usersWithoutClass = Math.max(0, resumo.totalUsuarios - resumo.vinculadosTurma);
  if (!isFilteredByClass && usersWithoutClass > 0) {
    alerts.push(
      `${usersWithoutClass} ${
        usersWithoutClass === 1 ? 'conta ainda não está vinculada' : 'contas ainda não estão vinculadas'
      } a uma turma.`
    );
  }

  const pushPct = formatPercent(resumo.usuariosComPush, resumo.vinculadosTurma);
  if (resumo.vinculadosTurma > 0 && pushPct < 50) {
    alerts.push(
      `Apenas ${pushPct}% dos alunos em turma ativaram notificações Push (${resumo.usuariosComPush} de ${resumo.vinculadosTurma}).`
    );
  }

  const classesWithoutRecentEvents = porTurma.filter(
    (t) => t.totalAlunos > 0 && t.eventosCriados7d === 0
  );
  if (classesWithoutRecentEvents.length > 0) {
    alerts.push(
      classesWithoutRecentEvents.length === 1
        ? `A turma ${classesWithoutRecentEvents[0].nomeOficial} não teve novos eventos cadastrados nos últimos 7 dias.`
        : `${classesWithoutRecentEvents.length} turmas com alunos não tiveram novos eventos nos últimos 7 dias.`
    );
  }

  if (alerts.length === 0) return null;

  return (
    <div className="rounded-2xl border border-amber-200/80 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-950/25 px-4 py-3 flex items-start gap-3">
      <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
      <div className="space-y-1 min-w-0">
        <p className="text-xs font-extrabold uppercase tracking-wider text-amber-800 dark:text-amber-300">
          Pontos de atenção
        </p>
        <ul className="space-y-0.5 text-xs text-amber-900/90 dark:text-amber-200/90 font-medium list-disc pl-4">
          {alerts.map((alert) => (
            <li key={alert}>{alert}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
