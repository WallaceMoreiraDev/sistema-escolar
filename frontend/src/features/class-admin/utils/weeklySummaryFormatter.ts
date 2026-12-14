import { EventDTO } from '@shared/types';

const TARGET_TIMEZONE = 'America/Sao_Paulo';

function formatDayHeading(date: Date): string {
  const formatted = new Intl.DateTimeFormat('pt-BR', {
    timeZone: TARGET_TIMEZONE,
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
  }).format(date);

  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

function formatDayKey(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TARGET_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function formatHour(date: Date): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: TARGET_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

/**
 * Formata os eventos dos próximos 7 dias em texto estruturado para WhatsApp
 * (negrito via `*`, sem emojis nativos e com link direto para o Prumo).
 */
export function formatWeeklySummaryForWhatsApp(
  events: EventDTO[],
  turmaNome?: string
): string {
  const sorted = [...events].sort(
    (a, b) => new Date(a.dataHoraLimite).getTime() - new Date(b.dataHoraLimite).getTime()
  );

  const grouped = new Map<string, { heading: string; items: EventDTO[] }>();

  for (const ev of sorted) {
    const dt = new Date(ev.dataHoraLimite);
    if (Number.isNaN(dt.getTime())) continue;

    const key = formatDayKey(dt);
    const existing = grouped.get(key);
    if (existing) {
      existing.items.push(ev);
    } else {
      grouped.set(key, {
        heading: formatDayHeading(dt),
        items: [ev],
      });
    }
  }

  const lines: string[] = [];
  const headerTitle = turmaNome
    ? `*Prumo Escolar — Resumo da Semana (${turmaNome})*`
    : '*Prumo Escolar — Resumo da Semana*';

  lines.push(headerTitle);
  lines.push('');

  for (const { heading, items } of grouped.values()) {
    lines.push(`*${heading}*`);
    for (const item of items) {
      const hour = formatHour(new Date(item.dataHoraLimite));
      const groupTag =
        item.grupoDestinatario === 'TURMA_A'
          ? ' [Turma A]'
          : item.grupoDestinatario === 'TURMA_B'
            ? ' [Turma B]'
            : '';

      lines.push(`- [${item.categoria}] *${item.materia}*${groupTag} (${hour})`);

      if (item.descricao && item.descricao.trim()) {
        const cleanDesc = item.descricao.trim().replace(/\s+/g, ' ');
        const truncated = cleanDesc.length > 120 ? `${cleanDesc.slice(0, 117)}...` : cleanDesc;
        lines.push(`  ${truncated}`);
      }
    }
    lines.push('');
  }

  lines.push('Acesse os detalhes e anexos no Prumo:');
  lines.push('https://prumoescolar.com.br/app/minha-turma');

  return lines.join('\n').trim();
}
