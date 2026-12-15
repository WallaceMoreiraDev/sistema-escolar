import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BellRing,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Database,
  HardDrive,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type {
  SecurityIncidentType,
  ServiceCheckItemDTO,
  ServiceHealthStatus,
  SystemDiagnosticsDTO,
} from '@shared/types';
import { useRunDiagnostics, useSecurityIncidents } from '../hooks/useAdminSystem';

const LAST_DIAGNOSTICS_STORAGE_KEY = 'prumo_admin_last_diagnostics';

function readCachedDiagnostics(): SystemDiagnosticsDTO | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LAST_DIAGNOSTICS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SystemDiagnosticsDTO;
    if (!parsed || !Array.isArray(parsed.services) || !parsed.checkedAt) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function saveCachedDiagnostics(data: SystemDiagnosticsDTO): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LAST_DIAGNOSTICS_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignora falhas de localStorage
  }
}

function getServiceIcon(id: ServiceCheckItemDTO['id']) {
  switch (id) {
    case 'database':
      return <Database className="w-5 h-5" />;
    case 'gemini_ai':
      return <Sparkles className="w-5 h-5" />;
    case 'storage':
      return <HardDrive className="w-5 h-5" />;
    case 'web_push':
      return <BellRing className="w-5 h-5" />;
  }
}

function getStatusBadge(status: ServiceHealthStatus) {
  switch (status) {
    case 'operational':
      return {
        label: 'Operacional',
        classes:
          'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
        icon: <CheckCircle2 className="w-3.5 h-3.5" />,
      };
    case 'degraded':
      return {
        label: 'Atenção',
        classes: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
        icon: <AlertTriangle className="w-3.5 h-3.5" />,
      };
    case 'unavailable':
      return {
        label: 'Indisponível',
        classes: 'bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300',
        icon: <XCircle className="w-3.5 h-3.5" />,
      };
  }
}

function getIncidentBadge(tipo: SecurityIncidentType) {
  switch (tipo) {
    case 'MODERATION_BLOCKED':
      return {
        label: 'Moderação (IA / Filtro)',
        classes: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
      };
    case 'STORAGE_ABUSE_BLOCKED':
      return {
        label: 'Cota de Storage (15 MB/dia)',
        classes: 'bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300',
      };
    case 'EVENT_SPAM_BLOCKED':
      return {
        label: 'Spam de Eventos (20/dia)',
        classes: 'bg-orange-100 text-orange-800 dark:bg-orange-500/15 dark:text-orange-300',
      };
  }
}

function formatDateTimeBRT(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function SystemHealthSection() {
  const [page, setPage] = useState(1);
  const [filterTipo, setFilterTipo] = useState<SecurityIncidentType | undefined>(undefined);
  const [cachedDiagnostics, setCachedDiagnostics] = useState<SystemDiagnosticsDTO | null>(
    readCachedDiagnostics
  );

  const diagnosticsMutation = useRunDiagnostics();
  const {
    data: incidentsResponse,
    isLoading: isLoadingIncidents,
    isError: isErrorIncidents,
    refetch: refetchIncidents,
  } = useSecurityIncidents(page, filterTipo);

  const diagnostics = diagnosticsMutation.data?.data ?? cachedDiagnostics;

  const handleRunDiagnostics = () => {
    diagnosticsMutation.mutate(undefined, {
      onSuccess: (res) => {
        if (res?.data) {
          saveCachedDiagnostics(res.data);
          setCachedDiagnostics(res.data);
        }
      },
    });
  };
  const incidents = incidentsResponse?.data ?? [];
  const pagination = incidentsResponse?.meta?.pagination ?? {
    page,
    limit: 5,
    total: 0,
    totalPages: 1,
  };

  return (
    <div className="space-y-8">
      {/* BLOCO 1: Diagnóstico ao vivo dos serviços */}
      <section className="glass-card p-6 sm:p-8 rounded-3xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-foreground">
                Saúde dos Serviços em Tempo Real
              </h2>
              <p className="text-xs text-muted-foreground font-medium">
                Testa ao vivo Postgres, IA Gemini (moderação/extração), Storage/Expurgo e Web Push.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRunDiagnostics}
            disabled={diagnosticsMutation.isPending}
            className="px-5 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs shadow-sm shadow-primary/20 flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-60 cursor-pointer self-start sm:self-center"
          >
            {diagnosticsMutation.isPending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Testando serviços...</span>
              </>
            ) : (
              <>
                <RefreshCw className="w-4 h-4" />
                <span>Testar Serviços Agora</span>
              </>
            )}
          </button>
        </div>

        {diagnosticsMutation.isError && (
          <div className="mb-5 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-700 dark:text-rose-300 font-medium flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Não foi possível executar o diagnóstico agora. Tente novamente.</span>
          </div>
        )}

        {!diagnostics && !diagnosticsMutation.isPending && (
          <div className="p-6 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700/80 text-center">
            <p className="text-xs text-muted-foreground font-medium">
              Clique em <strong>Testar Serviços Agora</strong> para disparar uma verificação ativa de latência, cota da IA Gemini e fila de expurgo.
            </p>
          </div>
        )}

        {diagnosticsMutation.isPending && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="p-4 rounded-2xl border border-slate-200/70 dark:border-slate-800/80 animate-pulse space-y-2.5"
              >
                <div className="h-4 w-1/2 rounded bg-slate-200 dark:bg-slate-800" />
                <div className="h-3 w-full rounded bg-slate-200/70 dark:bg-slate-800/70" />
              </div>
            ))}
          </div>
        )}

        {diagnostics && !diagnosticsMutation.isPending && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {diagnostics.services.map((service) => {
                const badge = getStatusBadge(service.status);
                return (
                  <div
                    key={service.id}
                    className="p-4 rounded-2xl bg-white/60 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 flex items-start gap-3.5"
                  >
                    <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-foreground flex items-center justify-center shrink-0">
                      {getServiceIcon(service.id)}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <h3 className="text-sm font-bold text-foreground">{service.nome}</h3>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1 ${badge.classes}`}
                        >
                          {badge.icon}
                          <span>{badge.label}</span>
                        </span>
                      </div>

                      <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                        {service.detalhe}
                      </p>

                      {service.latencyMs !== null && (
                        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1.5">
                          Latência: {service.latencyMs} ms
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <p className="text-[11px] font-medium text-muted-foreground text-right">
              Última verificação: {formatDateTimeBRT(diagnostics.checkedAt)}
            </p>
          </div>
        )}
      </section>

      {/* BLOCO 2: Registro de Incidentes e Bloqueios */}
      <section className="glass-card p-6 sm:p-8 rounded-3xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-foreground">
                Bloqueios & Alertas Anti-Abuso
              </h2>
              <p className="text-xs text-muted-foreground font-medium">
                Histórico de tentativas bloqueadas pela moderação ou pelas cotas diárias (20 eventos/dia e 15 MB anexos/dia por turma).
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <select
              aria-label="Filtrar incidentes por tipo"
              value={filterTipo ?? ''}
              onChange={(e) => {
                const val = e.target.value as SecurityIncidentType | '';
                setFilterTipo(val || undefined);
                setPage(1);
              }}
              className="px-3 py-2 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-xs font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
            >
              <option value="">Todos os tipos</option>
              <option value="MODERATION_BLOCKED">Moderação (IA / Filtro)</option>
              <option value="STORAGE_ABUSE_BLOCKED">Abuso de Storage (15 MB)</option>
              <option value="EVENT_SPAM_BLOCKED">Spam de Eventos (20/dia)</option>
            </select>

            <button
              type="button"
              onClick={() => void refetchIncidents()}
              title="Atualizar lista de incidentes"
              className="p-2 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {isLoadingIncidents ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="p-4 rounded-2xl border border-slate-200/70 dark:border-slate-800/80 animate-pulse space-y-2"
              >
                <div className="h-4 w-1/3 rounded bg-slate-200 dark:bg-slate-800" />
                <div className="h-3 w-full rounded bg-slate-200/70 dark:bg-slate-800/70" />
              </div>
            ))}
          </div>
        ) : isErrorIncidents ? (
          <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-700 dark:text-rose-300 font-medium">
            Não foi possível carregar os registros de segurança.
          </div>
        ) : incidents.length === 0 ? (
          <div className="p-8 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700/80 text-center">
            <p className="text-sm font-bold text-foreground">Nenhum bloqueio registrado</p>
            <p className="text-xs text-muted-foreground mt-1">
              Tentativas barradas pela moderação ou pelas travas de cota aparecerão aqui com sala e usuário.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {incidents.map((incident) => {
              const badge = getIncidentBadge(incident.tipo);
              return (
                <div
                  key={incident.id}
                  className="p-4 rounded-2xl bg-white/60 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${badge.classes}`}
                      >
                        {badge.label}
                      </span>
                      <span className="text-xs font-extrabold text-foreground">
                        {incident.usuarioNome}
                      </span>
                      {incident.turmaNome && (
                        <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-muted-foreground">
                          {incident.turmaNome}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-medium text-muted-foreground">
                      {formatDateTimeBRT(incident.createdAt)}
                    </span>
                  </div>

                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    {incident.motivo || 'Bloqueio acionado pelas regras de segurança.'}
                  </p>
                </div>
              );
            })}
          </div>
        )}

        {pagination.totalPages > 1 && (
          <div className="mt-5 flex items-center justify-between pt-4 border-t border-slate-200/70 dark:border-slate-800/80">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="px-3.5 py-2 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-xs font-bold text-foreground disabled:opacity-40 disabled:pointer-events-none flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Anterior</span>
            </button>

            <span className="text-xs font-semibold text-muted-foreground">
              Página {pagination.page} de {pagination.totalPages}
            </span>

            <button
              type="button"
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              disabled={page >= pagination.totalPages}
              className="px-3.5 py-2 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-xs font-bold text-foreground disabled:opacity-40 disabled:pointer-events-none flex items-center gap-1 cursor-pointer"
            >
              <span>Próxima</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
