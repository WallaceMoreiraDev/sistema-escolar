import { useMemo, useState } from 'react';
import { TrendingUp } from 'lucide-react';
import type { AdminGrowthDTO, AdminGrowthPointDTO } from '@shared/types';
import {
  formatShortDateFromYmd,
  GrowthPeriodDays,
  PERIOD_OPTIONS,
} from './statsUtils';

interface StatsGrowthSectionProps {
  growth: AdminGrowthDTO | undefined;
  isLoading: boolean;
  isError: boolean;
  periodDays: GrowthPeriodDays;
  selectedPeriodLabel: string;
  isFilteredByClass: boolean;
  onChangePeriod: (days: GrowthPeriodDays) => void;
  onRetry: () => void;
}

interface ChartBucket {
  key: string;
  shortLabel: string;
  fullLabel: string;
  novosUsuarios: number;
  novosEventos: number;
  tarefasConcluidas: number;
}

/**
 * Agrupa pontos diários YYYY-MM-DD em semanas (segunda a domingo) usando T12:00:00Z
 * para evitar deslocamento de -1 dia no fuso America/Sao_Paulo.
 */
function groupSeriesByWeek(points: AdminGrowthPointDTO[]): ChartBucket[] {
  const buckets = new Map<string, ChartBucket>();

  for (const point of points) {
    const [yearStr, monthStr, dayStr] = point.data.split('-');
    const year = Number(yearStr);
    const month = Number(monthStr);
    const day = Number(dayStr);
    if (!year || !month || !day) continue;

    const utcMidday = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
    const weekday = utcMidday.getUTCDay(); // 0=dom, 1=seg...
    const diffToMonday = weekday === 0 ? -6 : 1 - weekday;
    const monday = new Date(utcMidday.getTime() + diffToMonday * 86_400_000);
    const sunday = new Date(monday.getTime() + 6 * 86_400_000);

    const mondayYmd = monday.toISOString().slice(0, 10);
    const sundayYmd = sunday.toISOString().slice(0, 10);

    const existing = buckets.get(mondayYmd);
    if (existing) {
      existing.novosUsuarios += point.novosUsuarios;
      existing.novosEventos += point.novosEventos;
      existing.tarefasConcluidas += point.tarefasConcluidas;
    } else {
      const startShort = formatShortDateFromYmd(mondayYmd);
      const endShort = formatShortDateFromYmd(sundayYmd);
      buckets.set(mondayYmd, {
        key: mondayYmd,
        shortLabel: startShort,
        fullLabel: `Semana ${startShort} a ${endShort}`,
        novosUsuarios: point.novosUsuarios,
        novosEventos: point.novosEventos,
        tarefasConcluidas: point.tarefasConcluidas,
      });
    }
  }

  return Array.from(buckets.values());
}

/**
 * Bloco de Crescimento e Movimentação no Período com gráfico tocável/clicável.
 */
export function StatsGrowthSection({
  growth,
  isLoading,
  isError,
  periodDays,
  selectedPeriodLabel,
  isFilteredByClass,
  onChangePeriod,
  onRetry,
}: StatsGrowthSectionProps) {
  const [selectedBucketKey, setSelectedBucketKey] = useState<string | null>(null);

  const isWeeklyGrouped = periodDays >= 90;

  const chartBuckets = useMemo<ChartBucket[]>(() => {
    if (!growth?.serieDiaria?.length) return [];

    if (isWeeklyGrouped) {
      return groupSeriesByWeek(growth.serieDiaria);
    }

    return growth.serieDiaria.map((point) => {
      const short = formatShortDateFromYmd(point.data);
      return {
        key: point.data,
        shortLabel: short,
        fullLabel: `Dia ${short}`,
        novosUsuarios: point.novosUsuarios,
        novosEventos: point.novosEventos,
        tarefasConcluidas: point.tarefasConcluidas,
      };
    });
  }, [growth, isWeeklyGrouped]);

  const activeBucket = useMemo(() => {
    if (chartBuckets.length === 0) return null;
    if (selectedBucketKey) {
      const found = chartBuckets.find((b) => b.key === selectedBucketKey);
      if (found) return found;
    }
    return chartBuckets[chartBuckets.length - 1];
  }, [chartBuckets, selectedBucketKey]);

  const maxActivity = useMemo(
    () =>
      Math.max(
        1,
        ...chartBuckets.map((b) => b.novosUsuarios + b.novosEventos + b.tarefasConcluidas)
      ),
    [chartBuckets]
  );

  return (
    <div className="glass-card p-6 space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <TrendingUp className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Crescimento e Movimentação ({selectedPeriodLabel})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Cadastros, eventos criados, conclusões no período, avisos no mural e bloqueios.
            </p>
          </div>
        </div>

        <select
          aria-label="Filtrar crescimento por período"
          value={periodDays}
          onChange={(e) => {
            setSelectedBucketKey(null);
            onChangePeriod(Number(e.target.value) as GrowthPeriodDays);
          }}
          className="min-w-0 w-full lg:w-auto px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 [color-scheme:light] dark:[color-scheme:dark] border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none focus:ring-2 focus:ring-primary shadow-xs shrink-0 cursor-pointer"
        >
          {PERIOD_OPTIONS.map((opt) => (
            <option key={opt.days} value={opt.days}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 animate-pulse">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div
              key={idx}
              className="h-20 rounded-2xl bg-slate-200/70 dark:bg-slate-800/70"
            />
          ))}
        </div>
      ) : isError ? (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-700 dark:text-rose-300 font-medium flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span>
            Não foi possível carregar os dados de crescimento deste período.
          </span>
          <button
            type="button"
            onClick={onRetry}
            className="px-3 py-1.5 rounded-xl bg-rose-600 text-white font-bold shrink-0 cursor-pointer self-start sm:self-center"
          >
            Tentar novamente
          </button>
        </div>
      ) : growth ? (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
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
                Eventos
              </span>
              <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                {growth.totais.novosEventos}
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60">
              <span className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400">
                Conclusões (período)
              </span>
              <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
                {growth.totais.tarefasConcluidas}
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400">
                  Avisos Mural
                </span>
                {isFilteredByClass && (
                  <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                    Global
                  </span>
                )}
              </div>
              <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                {growth.totais.novosAvisosMural}
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 col-span-2 sm:col-span-1">
              <span className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400">
                Bloqueios
              </span>
              <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">
                {growth.totais.bloqueiosSeguranca}
              </p>
              <span className="block text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">
                Moderação e anti-abuso
              </span>
            </div>
          </div>

          {chartBuckets.length > 0 && (
            <div className="pt-2 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Movimentação {isWeeklyGrouped ? 'semanal' : 'diária'} (toque em uma barra para ver os detalhes)
                </p>
                {isWeeklyGrouped && (
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 self-start sm:self-auto">
                    Agrupado por semana
                  </span>
                )}
              </div>

              <div className="overflow-x-auto pb-1">
                <div className="flex items-end gap-1.5 h-24 min-w-[280px]">
                  {chartBuckets.map((bucket) => {
                    const totalPoint =
                      bucket.novosUsuarios + bucket.novosEventos + bucket.tarefasConcluidas;
                    const heightPct = Math.max(8, Math.round((totalPoint / maxActivity) * 100));
                    const isSelected = activeBucket?.key === bucket.key;

                    return (
                      <button
                        key={bucket.key}
                        type="button"
                        onClick={() => setSelectedBucketKey(bucket.key)}
                        aria-label={`${bucket.fullLabel}: ${bucket.novosUsuarios} novos usuários, ${bucket.novosEventos} eventos, ${bucket.tarefasConcluidas} conclusões`}
                        aria-pressed={isSelected}
                        className="flex-1 min-w-[14px] flex flex-col items-center gap-1 group cursor-pointer focus:outline-none"
                      >
                        <div className="w-full flex items-end justify-center h-16">
                          <div
                            style={{ height: `${heightPct}%` }}
                            className={`w-full max-w-[24px] rounded-t-md transition-colors duration-150 ${
                              isSelected
                                ? 'bg-primary ring-2 ring-primary/30'
                                : totalPoint > 0
                                  ? 'bg-primary/65 group-hover:bg-primary/90'
                                  : 'bg-slate-200 dark:bg-slate-800 group-hover:bg-slate-300 dark:group-hover:bg-slate-700'
                            }`}
                          />
                        </div>
                        <span
                          className={`text-[9px] font-semibold hidden md:block whitespace-nowrap ${
                            isSelected
                              ? 'text-primary font-bold'
                              : 'text-slate-400 dark:text-slate-500'
                          }`}
                        >
                          {bucket.shortLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {activeBucket && (
                <div className="p-3 rounded-xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-slate-800 dark:text-slate-100">
                    {activeBucket.fullLabel}
                  </span>
                  <div className="flex flex-wrap items-center gap-3 text-slate-600 dark:text-slate-300 font-semibold">
                    <span>
                      Novos usuários:{' '}
                      <strong className="text-slate-900 dark:text-white">
                        {activeBucket.novosUsuarios}
                      </strong>
                    </span>
                    <span>
                      Eventos:{' '}
                      <strong className="text-slate-900 dark:text-white">
                        {activeBucket.novosEventos}
                      </strong>
                    </span>
                    <span>
                      Conclusões:{' '}
                      <strong className="text-emerald-600 dark:text-emerald-400">
                        {activeBucket.tarefasConcluidas}
                      </strong>
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
