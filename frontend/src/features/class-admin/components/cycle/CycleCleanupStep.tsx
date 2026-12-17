import { Archive, KeyRound, Link2, Users } from 'lucide-react';
import { useArchivePreview } from '../../hooks/useClassCycle';
import { useUsefulLinks } from '../../hooks/useUsefulLinks';

export interface CycleCleanupValues {
  arquivarEventos: boolean;
  dataCorteYmd: string; // YYYY-MM-DD (America/Sao_Paulo)
  removerLinkIds: string[];
  pedirReconfirmacaoSubgrupo: boolean;
  gerarNovoCodigo: boolean;
}

interface CycleCleanupStepProps {
  turmaId?: string;
  codigoConviteAtual?: string | null;
  values: CycleCleanupValues;
  onChange: (next: CycleCleanupValues) => void;
}

/**
 * Converte YYYY-MM-DD para ISO UTC correspondente ao início do dia (00:00:00) em America/Sao_Paulo.
 */
export function buildBrtCutoffIso(ymd: string): string | undefined {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return undefined;
  const parsed = new Date(`${ymd}T00:00:00-03:00`);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return parsed.toISOString();
}

function formatYmdToBr(ymd: string): string {
  const parts = ymd.split('-');
  if (parts.length !== 3) return ymd;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

/**
 * Passo 2 do Assistente de Virada: Limpeza opcional e não destrutiva.
 */
export function CycleCleanupStep({
  turmaId,
  codigoConviteAtual,
  values,
  onChange,
}: CycleCleanupStepProps) {
  const dataCorteIso = values.arquivarEventos ? buildBrtCutoffIso(values.dataCorteYmd) : undefined;
  const { data: previewRes, isFetching: isFetchingPreview } = useArchivePreview(
    dataCorteIso,
    turmaId,
    values.arquivarEventos && Boolean(dataCorteIso)
  );
  const { data: linksRes, isLoading: isLoadingLinks } = useUsefulLinks(turmaId);

  const preview = previewRes?.data;
  const links = linksRes?.data ?? [];

  const toggleLinkId = (id: string) => {
    const exists = values.removerLinkIds.includes(id);
    onChange({
      ...values,
      removerLinkIds: exists
        ? values.removerLinkIds.filter((item) => item !== id)
        : [...values.removerLinkIds, id],
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
          2. Limpeza Opcional do Ciclo Anterior
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Nada é apagado permanentemente: eventos arquivados ficam guardados e podem ser restaurados por lote.
        </p>
      </div>

      {/* Arquivamento de eventos */}
      <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 space-y-3">
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={values.arquivarEventos}
            onChange={(e) => onChange({ ...values, arquivarEventos: e.target.checked })}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
          />
          <div className="min-w-0">
            <span className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
              <Archive className="w-4 h-4 text-primary shrink-0" />
              <span>Arquivar eventos do ciclo anterior</span>
            </span>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Move eventos antigos para o arquivo histórico sem apagar conclusões nem anexos recentes.
            </p>
          </div>
        </label>

        {values.arquivarEventos && (
          <div className="pl-7 space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <label
                htmlFor="cycle-cutoff-date"
                className="text-xs font-bold text-slate-700 dark:text-slate-300 shrink-0"
              >
                Data de corte:
              </label>
              <input
                id="cycle-cutoff-date"
                type="date"
                value={values.dataCorteYmd}
                onChange={(e) => onChange({ ...values, dataCorteYmd: e.target.value })}
                className="min-w-0 w-full sm:w-auto px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white [color-scheme:light] dark:[color-scheme:dark]"
              />
            </div>

            {values.dataCorteYmd && (
              <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                Arquivar eventos com entrega anterior a{' '}
                <strong>{formatYmdToBr(values.dataCorteYmd)}</strong> (eventos dessa data em diante
                permanecem ativos).
              </p>
            )}

            {isFetchingPreview ? (
              <p className="text-xs text-slate-400">Calculando prévia...</p>
            ) : preview ? (
              <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-xs font-bold">
                <span className="text-amber-600 dark:text-amber-400">
                  {preview.eventosParaArquivar}{' '}
                  {preview.eventosParaArquivar === 1 ? 'será arquivado' : 'serão arquivados'}
                </span>
                <span className="text-slate-400">·</span>
                <span className="text-emerald-600 dark:text-emerald-400">
                  {preview.eventosMantidos}{' '}
                  {preview.eventosMantidos === 1 ? 'será mantido' : 'serão mantidos'}
                </span>
              </div>
            ) : null}
          </div>
        )}
      </div>

      {/* Links úteis */}
      <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 space-y-3">
        <div className="flex items-center gap-2">
          <Link2 className="w-4 h-4 text-primary shrink-0" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Links úteis da turma ({links.length})
          </h3>
        </div>
        {isLoadingLinks ? (
          <p className="text-xs text-slate-400">Carregando links...</p>
        ) : links.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Nenhum link útil cadastrado atualmente nesta turma.
          </p>
        ) : (
          <div className="space-y-2">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Marque apenas os links que deseja remover neste novo ciclo (os demais permanecem):
            </p>
            <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
              {links.map((link) => (
                <label
                  key={link.id}
                  className="flex items-center gap-2.5 p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 cursor-pointer text-xs"
                >
                  <input
                    type="checkbox"
                    checked={values.removerLinkIds.includes(link.id)}
                    onChange={() => toggleLinkId(link.id)}
                    className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                  />
                  <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                    {link.titulo}
                  </span>
                </label>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Subgrupos e Código de convite */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={values.pedirReconfirmacaoSubgrupo}
            onChange={(e) =>
              onChange({ ...values, pedirReconfirmacaoSubgrupo: e.target.checked })
            }
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
          />
          <div className="min-w-0">
            <span className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
              <Users className="w-4 h-4 text-primary shrink-0" />
              <span>Pedir reconfirmação de subgrupos (para turmas com divisão A / B)</span>
            </span>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Pede aos alunos que confirmem se continuam na Turma A, B ou Geral.
            </p>
          </div>
        </label>

        <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 space-y-2">
          <span className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
            <KeyRound className="w-4 h-4 text-primary shrink-0" />
            <span>Código de convite ({codigoConviteAtual || '—'})</span>
          </span>
          <div className="space-y-1.5 text-xs">
            <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700 dark:text-slate-200">
              <input
                type="radio"
                name="codigo-convite-acao"
                checked={!values.gerarNovoCodigo}
                onChange={() => onChange({ ...values, gerarNovoCodigo: false })}
              />
              <span>Manter código atual</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700 dark:text-slate-200">
              <input
                type="radio"
                name="codigo-convite-acao"
                checked={values.gerarNovoCodigo}
                onChange={() => onChange({ ...values, gerarNovoCodigo: true })}
              />
              <span>Gerar novo código de convite</span>
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
