export type GrowthPeriodDays = 7 | 30 | 90 | 365;

export const PERIOD_OPTIONS: Array<{ days: GrowthPeriodDays; label: string }> = [
  { days: 7, label: 'Últimos 7 dias' },
  { days: 30, label: 'Últimos 30 dias' },
  { days: 90, label: 'Últimos 90 dias' },
  { days: 365, label: 'Último ano (365d)' },
];

export function formatPercent(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(100, Math.round((part / total) * 100));
}

export function formatValueWithPercent(part: number, total: number): string {
  return `${part} (${formatPercent(part, total)}%)`;
}

/**
 * Formata uma string YYYY-MM-DD para DD/MM sem deslocar o fuso horário local.
 */
export function formatShortDateFromYmd(ymd: string): string {
  const parts = ymd.split('-');
  if (parts.length !== 3) return ymd;
  return `${parts[2]}/${parts[1]}`;
}

/**
 * Formata um timestamp ISO UTC para data curta em America/Sao_Paulo.
 */
export function formatLastEventDate(isoString?: string | null): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
  }).format(date);
}
