export type ServiceHealthStatus = 'operational' | 'degraded' | 'unavailable';

export interface ServiceCheckItemDTO {
  id: 'database' | 'gemini_ai' | 'storage' | 'web_push';
  nome: string;
  status: ServiceHealthStatus;
  latencyMs: number | null;
  detalhe: string;
}

export interface StorageSummaryDTO {
  totalEventosAnexos: number;
  totalEventosAnexosExpirados: number;
  totalMuralAnexos: number;
  filaDelecaoPendente: number;
}

export interface SystemDiagnosticsDTO {
  checkedAt: string;
  overallStatus: ServiceHealthStatus;
  services: ServiceCheckItemDTO[];
  storageSummary: StorageSummaryDTO | null;
}

export type SecurityIncidentType =
  | 'MODERATION_BLOCKED'
  | 'STORAGE_ABUSE_BLOCKED'
  | 'EVENT_SPAM_BLOCKED';

export interface SecurityIncidentDTO {
  id: string;
  tipo: SecurityIncidentType;
  userId: string | null;
  usuarioNome: string;
  turmaId: string | null;
  turmaNome: string | null;
  recurso: string;
  motivo: string;
  createdAt: string;
}
