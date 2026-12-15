import { createPortal } from 'react-dom';
import { Printer, X } from 'lucide-react';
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

/**
 * Modal de prévia e impressão (Salvar como PDF) do Relatório Institucional do Prumo,
 * formatado com a logo oficial para apresentação à diretoria ou bancas acadêmicas.
 */
export function InstitutionalReportModal({
  isOpen,
  onClose,
  stats,
  growth,
  periodLabel,
  turmaLabel,
}: InstitutionalReportModalProps) {
  if (!isOpen || !stats) return null;

  const { resumo, porTurma } = stats;
  const generatedAt = formatDateTimeBRT(new Date());

  const handlePrint = () => {
    window.print();
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm overflow-y-auto print:static print:bg-white print:p-0 print:overflow-visible">
      <style>{`
        @media print {
          body > *:not(#prumo-institutional-report-root) {
            display: none !important;
          }
          @page {
            size: A4;
            margin: 14mm;
          }
        }
      `}</style>

      <div
        id="prumo-institutional-report-root"
        className="w-full max-w-4xl bg-white text-slate-900 rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-auto print:shadow-none print:border-none print:rounded-none print:max-w-none"
      >
        {/* Barra de ações (oculta na impressão) */}
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 print:hidden">
          <div>
            <p className="text-sm font-extrabold text-slate-900">
              Prévia do Relatório Institucional
            </p>
            <p className="text-xs text-slate-500">
              Use "Salvar como PDF" na janela de impressão para exportar o documento.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir / Salvar PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar prévia do relatório"
              className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Corpo do Relatório Imprimível */}
        <div className="p-8 sm:p-10 space-y-8">
          {/* Cabeçalho Institucional com Logo */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b-2 border-slate-900">
            <div className="flex items-center gap-4">
              <img
                src="/pwa-192x192.png"
                alt="Prumo - Plataforma Escolar"
                className="w-14 h-14 rounded-2xl object-contain border border-slate-200 p-1 bg-white"
              />
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
                  Prumo — Plataforma Escolar
                </h1>
                <p className="text-sm font-semibold text-slate-600">
                  Relatório Institucional de Adoção, Engajamento e Crescimento
                </p>
              </div>
            </div>

            <div className="text-left sm:text-right text-xs text-slate-600 space-y-1">
              <p>
                <strong>Escopo:</strong> {turmaLabel}
              </p>
              <p>
                <strong>Período de crescimento:</strong> {periodLabel}
              </p>
              <p>
                <strong>Gerado em:</strong> {generatedAt} (BRT)
              </p>
            </div>
          </div>

          {/* KPIs Gerais */}
          <div>
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-500 mb-3">
              Indicadores Consolidados da Plataforma
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70">
                <p className="text-xs font-semibold text-slate-500">Usuários Enturmados</p>
                <p className="text-2xl font-extrabold text-slate-900 mt-1">
                  {resumo.vinculadosTurma}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  de {resumo.totalUsuarios} cadastrados
                </p>
              </div>

              <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70">
                <p className="text-xs font-semibold text-slate-500">Ativos (7 dias)</p>
                <p className="text-2xl font-extrabold text-slate-900 mt-1">{resumo.ativos7d}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {formatPercent(resumo.ativos7d, resumo.vinculadosTurma)}% da base ativa
                </p>
              </div>

              <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70">
                <p className="text-xs font-semibold text-slate-500">Checklist Escolar</p>
                <p className="text-2xl font-extrabold text-slate-900 mt-1">
                  {resumo.totalChecks}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {resumo.usuariosUsandoChecklist} alunos concluindo tarefas
                </p>
              </div>

              <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70">
                <p className="text-xs font-semibold text-slate-500">PWA & Push Ativo</p>
                <p className="text-2xl font-extrabold text-slate-900 mt-1">
                  {resumo.usuariosPwaInstalado} / {resumo.usuariosComPush}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {resumo.dispositivosPush} dispositivos inscritos
                </p>
              </div>
            </div>
          </div>

          {/* Crescimento no Período */}
          {growth && (
            <div>
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-500 mb-3">
                Movimentação no Período ({periodLabel})
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="p-3.5 rounded-xl border border-slate-200">
                  <p className="text-[11px] font-semibold text-slate-500">Novos Usuários</p>
                  <p className="text-xl font-extrabold text-slate-900 mt-1">
                    +{growth.totais.novosUsuarios}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl border border-slate-200">
                  <p className="text-[11px] font-semibold text-slate-500">Atividades Criadas</p>
                  <p className="text-xl font-extrabold text-slate-900 mt-1">
                    {growth.totais.novosEventos}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl border border-slate-200">
                  <p className="text-[11px] font-semibold text-slate-500">Tarefas Concluídas</p>
                  <p className="text-xl font-extrabold text-slate-900 mt-1">
                    {growth.totais.tarefasConcluidas}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl border border-slate-200">
                  <p className="text-[11px] font-semibold text-slate-500">Avisos no Mural</p>
                  <p className="text-xl font-extrabold text-slate-900 mt-1">
                    {growth.totais.novosAvisosMural}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl border border-slate-200">
                  <p className="text-[11px] font-semibold text-slate-500">Bloqueios Segurança</p>
                  <p className="text-xl font-extrabold text-slate-900 mt-1">
                    {growth.totais.bloqueiosSeguranca}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Tabela por Turma */}
          {porTurma.length > 0 && (
            <div>
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-500 mb-3">
                Desempenho por Turma ({porTurma.length})
              </h2>
              <div className="overflow-x-auto border border-slate-200 rounded-2xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 text-slate-700 font-bold">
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
                  <tbody className="divide-y divide-slate-200">
                    {porTurma.map((t) => (
                      <tr key={t.turmaId}>
                        <td className="py-2.5 px-3 font-bold text-slate-900">{t.nomeOficial}</td>
                        <td className="py-2.5 px-3 text-slate-600">{t.turno}</td>
                        <td className="py-2.5 px-3 text-right font-semibold">{t.totalAlunos}</td>
                        <td className="py-2.5 px-3 text-right">{t.ativos7d}</td>
                        <td className="py-2.5 px-3 text-right">{t.usuariosUsandoChecklist}</td>
                        <td className="py-2.5 px-3 text-right">{t.usuariosComPush}</td>
                        <td className="py-2.5 px-3 text-right">{t.eventosCriados7d}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Rodapé */}
          <div className="pt-4 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
            <span>Prumo - Plataforma Escolar (prumoescolar.com.br)</span>
            <span>Relatório agregado sem exposição de dados pessoais (LGPD).</span>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
