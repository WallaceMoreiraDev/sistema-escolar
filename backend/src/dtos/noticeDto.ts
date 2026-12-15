import { Database } from '@shared/types/database.types';
import {
  NoticeDTO,
  NoticeAttachmentDTO,
  AvisoRemetente,
  AvisoBadge,
} from '@shared/types/notice.types';

export type RawNotice = Database['public']['Tables']['avisos_gerais']['Row'];
export type RawNoticeAttachment = Database['public']['Tables']['avisos_gerais_anexos']['Row'];

export type RawNoticeWithAttachments = RawNotice & {
  avisos_gerais_anexos?: RawNoticeAttachment[] | null;
};

/**
 * Data Transfer Object Mapper para Anexos Físicos do Mural Geral.
 */
export class NoticeAttachmentDTOConverter {
  static toDTO(raw: RawNoticeAttachment, downloadUrl?: string): NoticeAttachmentDTO {
    return {
      id: raw.id,
      avisoId: raw.aviso_id,
      nomeArquivo: raw.nome_arquivo,
      storagePath: raw.storage_path,
      tamanhoBytes: raw.tamanho_bytes,
      mimeType: raw.mime_type,
      downloadUrl,
      createdAt: raw.created_at,
    };
  }

  static toDTOList(rawList: RawNoticeAttachment[]): NoticeAttachmentDTO[] {
    return rawList.map((item) => NoticeAttachmentDTOConverter.toDTO(item));
  }
}

/**
 * Data Transfer Object Mapper para Avisos Gerais (GEMINI.md Seção 2 e Seção 4).
 * Mapeia snake_case do banco de dados para camelCase na API HTTP.
 */
export class NoticeDTOConverter {
  static toDTO(raw: RawNoticeWithAttachments): NoticeDTO {
    let links: Array<{ titulo: string; url: string }> = [];
    if (Array.isArray(raw.links)) {
      links = raw.links as unknown as Array<{ titulo: string; url: string }>;
    } else if (typeof raw.links === 'string') {
      try {
        const parsed = JSON.parse(raw.links);
        if (Array.isArray(parsed)) {
          links = parsed;
        }
      } catch {
        links = [];
      }
    }

    const sortedAttachments = Array.isArray(raw.avisos_gerais_anexos)
      ? [...raw.avisos_gerais_anexos].sort(
          (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        )
      : [];

    return {
      id: raw.id,
      titulo: raw.titulo,
      mensagem: raw.mensagem,
      remetente: raw.remetente as AvisoRemetente,
      badgeDestaque: raw.badge_destaque as AvisoBadge,
      dataPostagem: raw.data_postagem || new Date().toISOString(),
      gremioId: raw.gremio_id ?? null,
      links,
      imagemUrl: raw.imagem_url || null,
      anexos: NoticeAttachmentDTOConverter.toDTOList(sortedAttachments),
    };
  }

  static toDTOList(rawList: RawNoticeWithAttachments[]): NoticeDTO[] {
    return rawList.map((item) => this.toDTO(item));
  }
}
