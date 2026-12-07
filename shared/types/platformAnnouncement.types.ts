/**
 * Contratos compartilhados (SSOT) para o CMS Dinâmico de Comunicados da Plataforma
 * (Banners e Modais segmentados) consumidos pelo Backend e Frontend.
 */

export type AnnouncementType = 'BANNER' | 'MODAL';

export type AnnouncementStyle = 'info' | 'destaque' | 'alerta';

export type AnnouncementAudience =
  | 'TODOS'
  | 'COM_TURMA'
  | 'SEM_TURMA'
  | 'APENAS_LIDERES'
  | 'TURMA_ESPECIFICA';

export interface PlatformAnnouncementDTO {
  id: string;
  tipo: AnnouncementType;
  estilo: AnnouncementStyle;
  titulo: string;
  mensagem: string;
  ctaLabel: string | null;
  ctaUrl: string | null;
  publicoAlvo: AnnouncementAudience;
  turmaId: string | null;
  turmaNome?: string | null;
  dispensavel: boolean;
  ativo: boolean;
  expiraEm: string | null; // ISO 8601 UTC
  criadoPor: string | null;
  createdAt: string; // ISO 8601 UTC
  updatedAt: string; // ISO 8601 UTC
}

export interface CreatePlatformAnnouncementPayload {
  tipo: AnnouncementType;
  estilo?: AnnouncementStyle;
  titulo: string;
  mensagem: string;
  ctaLabel?: string | null;
  ctaUrl?: string | null;
  publicoAlvo?: AnnouncementAudience;
  turmaId?: string | null;
  dispensavel?: boolean;
  ativo?: boolean;
  expiraEm?: string | null;
}

export interface UpdatePlatformAnnouncementPayload {
  tipo?: AnnouncementType;
  estilo?: AnnouncementStyle;
  titulo?: string;
  mensagem?: string;
  ctaLabel?: string | null;
  ctaUrl?: string | null;
  publicoAlvo?: AnnouncementAudience;
  turmaId?: string | null;
  dispensavel?: boolean;
  ativo?: boolean;
  expiraEm?: string | null;
}

export interface ActiveAnnouncementsResponseDTO {
  banners: PlatformAnnouncementDTO[];
  modal: PlatformAnnouncementDTO | null;
}

export interface DismissAnnouncementResponseDTO {
  dismissed: boolean;
}
