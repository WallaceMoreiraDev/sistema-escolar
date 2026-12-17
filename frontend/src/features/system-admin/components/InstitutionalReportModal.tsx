import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Loader2, Printer, X } from 'lucide-react';
import type { AdminGrowthDTO, AdminStatsDTO } from '@shared/types';

interface InstitutionalReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  stats: AdminStatsDTO | undefined;
  growth: AdminGrowthDTO | undefined;
  periodLabel: string;
  turmaLabel: string;
}

function formatDateTimeBRT(date: Date): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function formatPercent(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(100, Math.round((part / total) * 100));
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function buildPrintableReportHtml(params: {
  stats: AdminStatsDTO;
  growth: AdminGrowthDTO | undefined;
  periodLabel: string;
  turmaLabel: string;
  generatedAt: string;
  logoUrl: string;
}): string {
  const { stats, growth, periodLabel, turmaLabel, generatedAt, logoUrl } = params;
  const { resumo, porTurma } = stats;
  const isFilteredByClass = turmaLabel !== 'Todas as Turmas (Global)';

  const growthSection = growth
    ? `
      <section class="section">
        <h2>Movimentação no Período (${escapeHtml(periodLabel)})</h2>
        <div class="grid-5">
          <div class="mini-card"><span>Novos Usuários</span><strong>+${growth.totais.novosUsuarios}</strong></div>
          <div class="mini-card"><span>Eventos Criados</span><strong>${growth.totais.novosEventos}</strong></div>
          <div class="mini-card"><span>Conclusões (período)</span><strong>${growth.totais.tarefasConcluidas}</strong></div>
          <div class="mini-card"><span>Avisos no Mural${isFilteredByClass ? ' (Global)' : ''}</span><strong>${growth.totais.novosAvisosMural}</strong></div>
          <div class="mini-card"><span>Bloqueios Segurança</span><strong>${growth.totais.bloqueiosSeguranca}</strong></div>
        </div>
      </section>
    `
    : '';

  const tableSection =
    porTurma.length > 0
      ? `
      <section class="section">
        <h2>Desempenho por Turma (${porTurma.length})</h2>
        <table>
          <thead>
            <tr>
              <th>Turma</th>
              <th>Turno</th>
              <th class="num">Alunos</th>
              <th class="num">Ativos 7d</th>
              <th class="num">Checklist</th>
              <th class="num">Push</th>
              <th class="num">Eventos 7d</th>
            </tr>
          </thead>
          <tbody>
            ${porTurma
              .map(
                (t) => `
              <tr>
                <td><strong>${escapeHtml(t.nomeOficial)}</strong></td>
                <td>${escapeHtml(t.turno)}</td>
                <td class="num">${t.totalAlunos}</td>
                <td class="num">${t.ativos7d}</td>
                <td class="num">${t.usuariosUsandoChecklist}</td>
                <td class="num">${t.usuariosComPush}</td>
                <td class="num">${t.eventosCriados7d}</td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </section>
    `
      : '';

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>Relatório Institucional - Prumo Escolar</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #0f172a;
      background: #ffffff;
      margin: 0;
      padding: 0;
      font-size: 12px;
      line-height: 1.45;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 2px solid #0f172a;
      padding-bottom: 14px;
      margin-bottom: 20px;
      gap: 16px;
    }
    .brand { display: flex; align-items: center; gap: 12px; }
    .brand img {
      width: 52px;
      height: 52px;
      border-radius: 12px;
      border: 1px solid #e2e8f0;
      object-fit: contain;
      padding: 3px;
    }
    .brand h1 { margin: 0; font-size: 20px; font-weight: 800; }
    .brand p { margin: 2px 0 0; font-size: 12px; color: #475569; font-weight: 600; }
    .meta { text-align: right; font-size: 11px; color: #475569; }
    .meta p { margin: 2px 0; }
    .section { margin-bottom: 20px; }
    h2 {
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #475569;
      margin: 0 0 10px;
    }
    .grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
    .grid-5 { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; }
    .card, .mini-card {
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      padding: 10px 12px;
      background: #f8fafc;
    }
    .card span, .mini-card span { display: block; font-size: 10px; color: #64748b; font-weight: 700; }
    .card strong { display: block; font-size: 20px; margin-top: 4px; color: #0f172a; }
    .mini-card strong { display: block; font-size: 17px; margin-top: 4px; color: #0f172a; }
    .card small { display: block; font-size: 10px; color: #64748b; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; border: 1px solid #cbd5e1; }
    th, td { padding: 8px 10px; border-bottom: 1px solid #e2e8f0; text-align: left; font-size: 11px; }
    th { background: #f1f5f9; font-weight: 700; color: #334155; }
    th.num, td.num { text-align: right; }
    .footer {
      border-top: 1px solid #cbd5e1;
      padding-top: 10px;
      margin-top: 24px;
      display: flex;
      justify-content: space-between;
      font-size: 10px;
      color: #64748b;
    }
  </style>
</head>
<body>
  <header class="header">
    <div class="brand">
      <img src="${escapeHtml(logoUrl)}" alt="Prumo Escolar" />
      <div>
        <h1>Prumo — Plataforma Escolar</h1>
        <p>Relatório Institucional de Adoção, Engajamento e Crescimento</p>
      </div>
    </div>
    <div class="meta">
      <p><strong>Escopo:</strong> ${escapeHtml(turmaLabel)}</p>
      <p><strong>Período:</strong> ${escapeHtml(periodLabel)}</p>
      <p><strong>Gerado em:</strong> ${escapeHtml(generatedAt)} (BRT)</p>
    </div>
  </header>

  <section class="section">
    <h2>Indicadores Consolidados da Plataforma</h2>
    <div class="grid-4">
      <div class="card">
        <span>Usuários Enturmados</span>
        <strong>${resumo.vinculadosTurma}</strong>
        <small>de ${resumo.totalUsuarios} cadastrados</small>
      </div>
      <div class="card">
        <span>Ativos (7 dias)</span>
        <strong>${resumo.ativos7d}</strong>
        <small>${formatPercent(resumo.ativos7d, resumo.vinculadosTurma)}% de ${resumo.vinculadosTurma} • 30d: ${resumo.ativos30d ?? '—'}</small>
      </div>
      <div class="card">
        <span>Checklist Escolar</span>
        <strong>${resumo.totalChecks}</strong>
        <small>${resumo.usuariosUsandoChecklist} alunos concluindo tarefas</small>
      </div>
      <div class="card">
        <span>PWA & Push Ativo</span>
        <strong>${resumo.usuariosPwaInstalado} / ${resumo.usuariosComPush}</strong>
        <small>${resumo.dispositivosPush} dispositivos inscritos</small>
      </div>
    </div>
  </section>

  ${growthSection}
  ${tableSection}

  <footer class="footer">
    <span>Prumo - Plataforma Escolar (prumoescolar.com.br)</span>
    <span>Relatório agregado sem exposição de dados pessoais (LGPD).</span>
  </footer>
</body>
</html>`;
}

/**
 * Modal de pré-visualização no tema do sistema + exportação/impressão em PDF
 * utilizando um iframe isolado para garantir que o documento nunca saia em branco.
 */
export function InstitutionalReportModal({
  isOpen,
  onClose,
  stats,
  growth,
  periodLabel,
  turmaLabel,
}: InstitutionalReportModalProps) {
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  if (!isOpen || !stats) return null;

  const { resumo, porTurma } = stats;
  const isFilteredByClass = turmaLabel !== 'Todas as Turmas (Global)';
  const generatedAt = formatDateTimeBRT(new Date());

  const loadLogoAsDataUrl = async (): Promise<string | null> => {
    try {
      const response = await fetch(`${window.location.origin}/pwa-192x192.png`);
      if (!response.ok) return null;
      const blob = await response.blob();
      return await new Promise<string | null>((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () =>
          resolve(typeof reader.result === 'string' ? reader.result : null);
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(blob);
      });
    } catch {
      return null;
    }
  };

  const handleDownloadPdf = async () => {
    if (isDownloadingPdf) return;
    setIsDownloadingPdf(true);
    try {
      const [{ jsPDF }, logoDataUrl] = await Promise.all([
        import('jspdf'),
        loadLogoAsDataUrl(),
      ]);

      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageWidth = doc.internal.pageSize.getWidth();
      const margin = 15;
      const contentWidth = pageWidth - margin * 2;
      let y = 16;

      // Cabeçalho institucional com logo
      if (logoDataUrl) {
        doc.addImage(logoDataUrl, 'PNG', margin, y, 14, 14);
      }
      const titleX = logoDataUrl ? margin + 18 : margin;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.setTextColor(15, 23, 42);
      doc.text('Prumo — Plataforma Escolar', titleX, y + 6);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(71, 85, 105);
      doc.text(
        'Relatório Institucional de Adoção, Engajamento e Crescimento',
        titleX,
        y + 12
      );

      y += 18;
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `Escopo: ${turmaLabel}  |  Período: ${periodLabel}  |  Gerado em: ${generatedAt} (BRT)`,
        margin,
        y
      );

      y += 4;
      doc.setDrawColor(15, 23, 42);
      doc.setLineWidth(0.5);
      doc.line(margin, y, pageWidth - margin, y);
      y += 8;

      // Indicadores Consolidados
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(71, 85, 105);
      doc.text('INDICADORES CONSOLIDADOS DA PLATAFORMA', margin, y);
      y += 4;

      const kpiCards = [
        {
          label: 'Usuários Enturmados',
          value: String(resumo.vinculadosTurma),
          sub: `de ${resumo.totalUsuarios} cadastrados`,
        },
        {
          label: 'Ativos (7 dias)',
          value: String(resumo.ativos7d),
          sub: `${formatPercent(resumo.ativos7d, resumo.vinculadosTurma)}% da base ativa`,
        },
        {
          label: 'Checklist Escolar',
          value: String(resumo.totalChecks),
          sub: `${resumo.usuariosUsandoChecklist} alunos concluindo`,
        },
        {
          label: 'PWA / Push Ativo',
          value: `${resumo.usuariosPwaInstalado} / ${resumo.usuariosComPush}`,
          sub: `${resumo.dispositivosPush} dispositivos`,
        },
      ];

      const cardW = (contentWidth - 9) / 4;
      kpiCards.forEach((card, idx) => {
        const x = margin + idx * (cardW + 3);
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(203, 213, 225);
        doc.roundedRect(x, y, cardW, 20, 2, 2, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(100, 116, 139);
        doc.text(card.label, x + 3, y + 5);

        doc.setFontSize(13);
        doc.setTextColor(15, 23, 42);
        doc.text(card.value, x + 3, y + 12);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);
        doc.setTextColor(100, 116, 139);
        doc.text(card.sub, x + 3, y + 17);
      });

      y += 28;

      // Movimentação no período
      if (growth) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(71, 85, 105);
        doc.text(`MOVIMENTAÇÃO NO PERÍODO (${periodLabel.toUpperCase()})`, margin, y);
        y += 4;

        const growthCards = [
          { label: 'Novos Usuários', value: `+${growth.totais.novosUsuarios}` },
          { label: 'Atividades', value: String(growth.totais.novosEventos) },
          { label: 'Conclusões', value: String(growth.totais.tarefasConcluidas) },
          { label: 'Avisos Mural', value: String(growth.totais.novosAvisosMural) },
          { label: 'Bloqueios', value: String(growth.totais.bloqueiosSeguranca) },
        ];

        const gCardW = (contentWidth - 12) / 5;
        growthCards.forEach((card, idx) => {
          const x = margin + idx * (gCardW + 3);
          doc.setFillColor(248, 250, 252);
          doc.setDrawColor(203, 213, 225);
          doc.roundedRect(x, y, gCardW, 16, 2, 2, 'FD');

          doc.setFont('helvetica', 'bold');
          doc.setFontSize(7);
          doc.setTextColor(100, 116, 139);
          doc.text(card.label, x + 2.5, y + 5);

          doc.setFontSize(12);
          doc.setTextColor(15, 23, 42);
          doc.text(card.value, x + 2.5, y + 12.5);
        });

        y += 24;
      }

      // Tabela por turma
      if (porTurma.length > 0) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(71, 85, 105);
        doc.text(`DESEMPENHO POR TURMA (${porTurma.length})`, margin, y);
        y += 4;

        const colWidths = [62, 22, 18, 20, 20, 18, 20];
        const headers = ['Turma', 'Turno', 'Alunos', 'Ativos 7d', 'Checklist', 'Push', 'Ev. 7d'];

        doc.setFillColor(241, 245, 249);
        doc.rect(margin, y, contentWidth, 7, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(51, 65, 85);

        let colX = margin + 2;
        headers.forEach((h, idx) => {
          doc.text(h, colX, y + 4.8);
          colX += colWidths[idx];
        });
        y += 7;

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        porTurma.forEach((t) => {
          if (y > 272) {
            doc.addPage();
            y = 16;
          }
          doc.setDrawColor(226, 232, 240);
          doc.line(margin, y + 6.5, pageWidth - margin, y + 6.5);

          let rowX = margin + 2;
          const rowValues = [
            t.nomeOficial.slice(0, 34),
            t.turno,
            String(t.totalAlunos),
            String(t.ativos7d),
            String(t.usuariosUsandoChecklist),
            String(t.usuariosComPush),
            String(t.eventosCriados7d),
          ];
          doc.setTextColor(15, 23, 42);
          rowValues.forEach((val, idx) => {
            doc.text(val, rowX, y + 4.5);
            rowX += colWidths[idx];
          });
          y += 7;
        });
      }

      // Rodapé
      const pageHeight = doc.internal.pageSize.getHeight();
      doc.setDrawColor(203, 213, 225);
      doc.line(margin, pageHeight - 14, pageWidth - margin, pageHeight - 14);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text('Prumo - Plataforma Escolar (prumoescolar.com.br)', margin, pageHeight - 9);
      doc.text(
        'Relatório agregado sem exposição de dados pessoais (LGPD).',
        pageWidth - margin,
        pageHeight - 9,
        { align: 'right' }
      );

      const dateSlug = new Date().toISOString().slice(0, 10);
      doc.save(`relatorio-prumo-${dateSlug}.pdf`);
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const handlePrintPdf = () => {
    const logoUrl = `${window.location.origin}/pwa-192x192.png`;
    const html = buildPrintableReportHtml({
      stats,
      growth,
      periodLabel,
      turmaLabel,
      generatedAt,
      logoUrl,
    });

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc || !iframe.contentWindow) {
      document.body.removeChild(iframe);
      return;
    }

    doc.open();
    doc.write(html);
    doc.close();

    const triggerPrint = () => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      window.setTimeout(() => {
        if (document.body.contains(iframe)) {
          document.body.removeChild(iframe);
        }
      }, 1500);
    };

    const img = doc.querySelector('img');
    if (img && !img.complete) {
      img.onload = triggerPrint;
      img.onerror = triggerPrint;
    } else {
      window.setTimeout(triggerPrint, 150);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="glass-panel w-full max-w-4xl rounded-3xl shadow-2xl border border-slate-200/80 dark:border-slate-700/80 overflow-hidden my-auto animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Barra de ações */}
        <div className="px-6 py-4 bg-slate-100/80 dark:bg-slate-900/80 border-b border-slate-200/80 dark:border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-extrabold text-foreground">
              Pré-visualização do Relatório Institucional
            </p>
            <p className="text-xs text-muted-foreground">
              Baixe o PDF diretamente ou imprima em formato A4.
            </p>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-center">
            <button
              type="button"
              onClick={() => void handleDownloadPdf()}
              disabled={isDownloadingPdf}
              className="px-4 py-2 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold flex items-center gap-2 transition-all active:scale-95 shadow-sm shadow-primary/20 disabled:opacity-60 cursor-pointer"
            >
              {isDownloadingPdf ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Gerando PDF...</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  <span>Salvar PDF</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handlePrintPdf}
              className="px-4 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-foreground text-xs font-bold flex items-center gap-2 transition-all active:scale-95 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar prévia do relatório"
              className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Prévia no tema confortável do sistema */}
        <div className="p-6 sm:p-8 space-y-6 max-h-[75vh] overflow-y-auto">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200/80 dark:border-slate-800">
            <div className="flex items-center gap-3.5">
              <img
                src="/pwa-192x192.png"
                alt="Prumo - Plataforma Escolar"
                className="w-12 h-12 rounded-2xl object-contain border border-slate-200 dark:border-slate-700 p-1 bg-white"
              />
              <div>
                <h2 className="text-xl font-extrabold text-foreground">
                  Prumo — Plataforma Escolar
                </h2>
                <p className="text-xs font-semibold text-muted-foreground">
                  Relatório Institucional de Adoção, Engajamento e Crescimento
                </p>
              </div>
            </div>

            <div className="text-left sm:text-right text-xs text-muted-foreground space-y-0.5">
              <p>
                <strong className="text-foreground">Escopo:</strong> {turmaLabel}
              </p>
              <p>
                <strong className="text-foreground">Período:</strong> {periodLabel}
              </p>
              <p>
                <strong className="text-foreground">Gerado em:</strong> {generatedAt} (BRT)
              </p>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground mb-3">
              Indicadores Consolidados da Plataforma
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/60 dark:bg-slate-900/60">
                <p className="text-xs font-semibold text-muted-foreground">Usuários Enturmados</p>
                <p className="text-2xl font-extrabold text-foreground mt-1">
                  {resumo.vinculadosTurma}
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  de {resumo.totalUsuarios} cadastrados
                </p>
              </div>

              <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/60 dark:bg-slate-900/60">
                <p className="text-xs font-semibold text-muted-foreground">Ativos (7 dias)</p>
                <p className="text-2xl font-extrabold text-foreground mt-1">{resumo.ativos7d}</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  {formatPercent(resumo.ativos7d, resumo.vinculadosTurma)}% de {resumo.vinculadosTurma}{' '}
                  • 30d: {resumo.ativos30d ?? '—'}
                </p>
              </div>

              <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/60 dark:bg-slate-900/60">
                <p className="text-xs font-semibold text-muted-foreground">Checklist Escolar</p>
                <p className="text-2xl font-extrabold text-foreground mt-1">
                  {resumo.totalChecks}
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  {resumo.usuariosUsandoChecklist} alunos concluindo tarefas
                </p>
              </div>

              <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/60 dark:bg-slate-900/60">
                <p className="text-xs font-semibold text-muted-foreground">PWA & Push Ativo</p>
                <p className="text-2xl font-extrabold text-foreground mt-1">
                  {resumo.usuariosPwaInstalado} / {resumo.usuariosComPush}
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  {resumo.dispositivosPush} dispositivos inscritos
                </p>
              </div>
            </div>
          </div>

          {growth && (
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground mb-3">
                Movimentação no Período ({periodLabel})
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/60 dark:bg-slate-900/60">
                  <p className="text-[11px] font-semibold text-muted-foreground">Novos Usuários</p>
                  <p className="text-xl font-extrabold text-foreground mt-1">
                    +{growth.totais.novosUsuarios}
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/60 dark:bg-slate-900/60">
                  <p className="text-[11px] font-semibold text-muted-foreground">Eventos</p>
                  <p className="text-xl font-extrabold text-foreground mt-1">
                    {growth.totais.novosEventos}
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/60 dark:bg-slate-900/60">
                  <p className="text-[11px] font-semibold text-muted-foreground">
                    Conclusões (período)
                  </p>
                  <p className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">
                    {growth.totais.tarefasConcluidas}
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/60 dark:bg-slate-900/60">
                  <p className="text-[11px] font-semibold text-muted-foreground">
                    Avisos Mural{isFilteredByClass ? ' (Global)' : ''}
                  </p>
                  <p className="text-xl font-extrabold text-foreground mt-1">
                    {growth.totais.novosAvisosMural}
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/60 dark:bg-slate-900/60">
                  <p className="text-[11px] font-semibold text-muted-foreground">Bloqueios</p>
                  <p className="text-xl font-extrabold text-amber-600 dark:text-amber-400 mt-1">
                    {growth.totais.bloqueiosSeguranca}
                  </p>
                </div>
              </div>
            </div>
          )}

          {porTurma.length > 0 && (
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground mb-3">
                Desempenho por Turma ({porTurma.length})
              </h3>
              <div className="overflow-x-auto border border-slate-200/80 dark:border-slate-800 rounded-2xl bg-white/50 dark:bg-slate-900/50">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100/80 dark:bg-slate-800/80 text-foreground font-bold">
                    <tr>
                      <th className="py-2.5 px-3">Turma</th>
                      <th className="py-2.5 px-3">Turno</th>
                      <th className="py-2.5 px-3 text-right">Alunos</th>
                      <th className="py-2.5 px-3 text-right">Ativos 7d</th>
                      <th className="py-2.5 px-3 text-right">Checklist</th>
                      <th className="py-2.5 px-3 text-right">Push</th>
                      <th className="py-2.5 px-3 text-right">Eventos 7d</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
                    {porTurma.map((t) => (
                      <tr key={t.turmaId}>
                        <td className="py-2.5 px-3 font-bold text-foreground">{t.nomeOficial}</td>
                        <td className="py-2.5 px-3 text-muted-foreground">{t.turno}</td>
                        <td className="py-2.5 px-3 text-right font-semibold text-foreground">
                          {t.totalAlunos}
                        </td>
                        <td className="py-2.5 px-3 text-right text-foreground">{t.ativos7d}</td>
                        <td className="py-2.5 px-3 text-right text-foreground">
                          {t.usuariosUsandoChecklist}
                        </td>
                        <td className="py-2.5 px-3 text-right text-foreground">
                          {t.usuariosComPush}
                        </td>
                        <td className="py-2.5 px-3 text-right text-primary font-bold">
                          {t.eventosCriados7d}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
