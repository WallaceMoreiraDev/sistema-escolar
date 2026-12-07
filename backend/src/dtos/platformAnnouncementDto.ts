import { Database } from '@shared/types/database.types';
import {
  AnnouncementAudience,
  AnnouncementStyle,
  AnnouncementType,
  PlatformAnnouncementDTO,
} from '@shared/types/platformAnnouncement.types';

export type RawPlatformAnnouncement =
  Database['public']['Tables']['comunicados_plataforma']['Row'];

export type RawPlatformAnnouncementWithTurma = RawPlatformAnnouncement & {
  turmas?: { nome_oficial: string } | { nome_oficial: string }[] | null;
};

/**
 * Data Transfer Object Mapper para Comunicados Dinâmicos da Plataforma (GEMINI.md Seção 4).
 * Converte colunas `snake_case` do banco para contratos `camelCase` compartilhados.
 */
export class PlatformAnnouncementDTOConverter {
  static toDTO(raw: RawPlatformAnnouncementWithTurma): PlatformAnnouncementDTO {
    const turmaJoin = Array.isArray(raw.turmas) ? raw.turmas[0] : raw.turmas;

    return {
      id: raw.id,
      tipo: raw.tipo as AnnouncementType,
      estilo: raw.estilo as AnnouncementStyle,
      titulo: raw.titulo,
      mensagem: raw.mensagem,
      ctaLabel: raw.cta_label ?? null,
      ctaUrl: raw.cta_url ?? null,
      publicoAlvo: raw.publico_alvo as AnnouncementAudience,
      turmaId: raw.turma_id ?? null,
      turmaNome: turmaJoin?.nome_oficial ?? null,
      dispensavel: raw.dispensavel,
      ativo: raw.ativo,
      expiraEm: raw.expira_em ?? null,
      criadoPor: raw.criado_por ?? null,
      createdAt: raw.created_at,
      updatedAt: raw.updated_at,
    };
  }

  static toDTOList(rawList: RawPlatformAnnouncementWithTurma[]): PlatformAnnouncementDTO[] {
    return rawList.map((item) => PlatformAnnouncementDTOConverter.toDTO(item));
  }
}
