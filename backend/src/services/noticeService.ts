import { NoticeRepository, UpdateNoticeData } from '../repositories/noticeRepository';
import { RawNoticeAttachment, RawNoticeWithAttachments } from '../dtos/noticeDto';
import {
  AttachmentDownloadResponseDTO,
  CreateNoticePayload,
  UpdateNoticePayload,
} from '@shared/types';
import { Json } from '@shared/types/database.types';
import {
  AllowedAttachmentMimeType,
  MAX_ATTACHMENT_BYTES,
  isInlineSafeAttachmentMimeType,
} from '@shared/constants/attachments';
import { ModerationService } from './moderationService';
import {
  AttachmentFilePayload,
  validateAttachmentSecurity,
} from '../utils/fileSecurity';
import { AppError } from '../utils/AppError';

export interface PaginatedNoticesResponse {
  notices: RawNoticeWithAttachments[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export class NoticeService {
  private static readonly PAGE_LIMIT = 5;
  private static readonly ALLOWED_LEGACY_IMAGE_TYPES: readonly AllowedAttachmentMimeType[] = [
    'image/jpeg',
    'image/png',
    'image/webp',
  ];

  constructor(
    private readonly repo: NoticeRepository,
    private readonly moderationService: ModerationService = new ModerationService()
  ) {}

  /**
   * Lista avisos gerais com limite de 5 itens por página.
   */
  async listNotices(
    page: number,
    origem: 'todos' | 'escola' | 'gremio' = 'todos'
  ): Promise<PaginatedNoticesResponse> {
    const limit = NoticeService.PAGE_LIMIT;
    const safePage = page > 0 ? page : 1;

    const { notices, total } = await this.repo.listPaginated(safePage, limit, origem);
    const totalPages = total > 0 ? Math.ceil(total / limit) : 1;

    return {
      notices,
      pagination: {
        page: safePage,
        limit,
        total,
        totalPages,
      },
    };
  }

  /**
   * Busca um aviso pelo ID ou lança NOT_FOUND.
   */
  async getNoticeById(id: string): Promise<RawNoticeWithAttachments> {
    const notice = await this.repo.findById(id);

    if (!notice) {
      throw new AppError('NOT_FOUND', 404, 'Aviso não encontrado.');
    }

    return notice;
  }

  /**
   * Cria um novo aviso geral com moderação de conteúdo em duas camadas.
   */
  async createNotice(payload: CreateNoticePayload): Promise<RawNoticeWithAttachments> {
    const textsToModerate = [
      payload.titulo,
      payload.mensagem,
      ...(payload.links || []).map((l) => `${l.titulo} ${l.url}`),
    ]
      .filter(Boolean)
      .join(' ');

    await this.moderationService.validate(textsToModerate);

    const linksValue: NonNullable<Json> = (payload.links || []) as unknown as NonNullable<Json>;

    try {
      return await this.repo.create({
        titulo: payload.titulo,
        mensagem: payload.mensagem,
        remetente: payload.remetente,
        badge_destaque: payload.badgeDestaque,
        links: linksValue,
      });
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new AppError('INTERNAL_SERVER_ERROR', 500, 'Falha ao cadastrar o aviso.');
    }
  }

  /**
   * Atualiza um aviso geral existente ou lança NOT_FOUND.
   */
  async updateNotice(id: string, payload: UpdateNoticePayload): Promise<RawNoticeWithAttachments> {
    const textsToModerate = [
      payload.titulo,
      payload.mensagem,
      ...(payload.links || []).map((l) => `${l.titulo} ${l.url}`),
    ]
      .filter(Boolean)
      .join(' ');

    await this.moderationService.validate(textsToModerate);

    const updateData: UpdateNoticeData = {
      titulo: payload.titulo,
      mensagem: payload.mensagem,
      remetente: payload.remetente,
      badge_destaque: payload.badgeDestaque,
    };

    if (payload.links !== undefined) {
      updateData.links = payload.links as unknown as NonNullable<Json>;
    }

    const updated = await this.repo.update(id, updateData);

    if (!updated) {
      throw new AppError('NOT_FOUND', 404, 'Aviso não encontrado para atualização.');
    }

    return updated;
  }

  // ===========================================================================
  // MÉTODOS LEGADOS DE IMAGEM DE DESTAQUE (Zero Downtime)
  // ===========================================================================

  /**
   * Realiza upload de imagem de destaque legada para o aviso geral no Supabase Storage,
   * aplicando validação rigorosa de MIME, extensão e Magic Bytes.
   */
  async uploadNoticeImage(id: string, file: AttachmentFilePayload): Promise<RawNoticeWithAttachments> {
    const notice = await this.getNoticeById(id);

    const validated = validateAttachmentSecurity(file, NoticeService.ALLOWED_LEGACY_IMAGE_TYPES);

    // Se o aviso já possuir imagem anterior, remove do storage antes de gravar a nova
    if (notice.imagem_storage_path) {
      try {
        await this.repo.removeStorageFiles([notice.imagem_storage_path]);
      } catch (err) {
        console.error('Falha ao remover imagem anterior do storage:', err);
      }
    }

    const storagePath = `avisos/${id}/${crypto.randomUUID()}-${validated.storageFileName}`;

    // Upload no bucket Supabase Storage
    await this.repo.uploadStorageFile(storagePath, file.data, validated.mimeType);

    let signedUrl: string;
    try {
      signedUrl = await this.repo.createSignedUrl(storagePath, 86400);
    } catch (urlError) {
      try {
        await this.repo.removeStorageFiles([storagePath]);
      } catch {
        // Falha no rollback ignorada
      }
      throw urlError;
    }

    // Atualização no banco de dados com rollback físico em caso de erro
    try {
      const updated = await this.repo.update(id, {
        imagem_storage_path: storagePath,
        imagem_url: signedUrl,
      });

      if (!updated) {
        throw new AppError('NOT_FOUND', 404, 'Aviso não encontrado para vinculação da imagem.');
      }

      return updated;
    } catch (dbError) {
      try {
        await this.repo.removeStorageFiles([storagePath]);
      } catch {
        // Falha no rollback ignorada
      }
      throw dbError;
    }
  }

  /**
   * Remove a imagem de destaque legada do aviso geral (Storage e Banco).
   */
  async removeNoticeImage(id: string): Promise<RawNoticeWithAttachments> {
    const notice = await this.getNoticeById(id);

    if (notice.imagem_storage_path) {
      try {
        await this.repo.removeStorageFiles([notice.imagem_storage_path]);
      } catch (err) {
        console.error('Falha ao remover imagem do storage:', err);
      }
    }

    const updated = await this.repo.update(id, {
      imagem_storage_path: null,
      imagem_url: null,
    });

    if (!updated) {
      throw new AppError('NOT_FOUND', 404, 'Aviso não encontrado para remoção da imagem.');
    }

    return updated;
  }

  // ===========================================================================
  // MÉTODOS UNIFICADOS DE MÚLTIPLOS ANEXOS (public.avisos_gerais_anexos)
  // ===========================================================================

  /**
   * Realiza upload de anexo físico para um aviso geral no bucket `mural-anexos`.
   * Valida MIME, extensão, Magic Bytes, tamanho individual e cota cumulativa de 5 MB por aviso.
   * Executa rollback físico no Storage em caso de erro ao registrar no banco.
   */
  async uploadAttachment(
    userId: string,
    avisoId: string,
    file: AttachmentFilePayload
  ): Promise<RawNoticeAttachment> {
    const notice = await this.getNoticeById(avisoId);

    const validated = validateAttachmentSecurity(file);

    const currentTotalBytes = (notice.avisos_gerais_anexos || []).reduce(
      (acc, curr) => acc + (curr.tamanho_bytes || 0),
      0
    );

    if (currentTotalBytes + validated.sizeBytes > MAX_ATTACHMENT_BYTES) {
      throw new AppError(
        'ATTACHMENT_LIMIT_EXCEEDED',
        400,
        'Cota cumulativa de 5 MB por aviso excedida. Exclua anexos anteriores para liberar espaço.'
      );
    }

    const storagePath = `avisos/${avisoId}/${crypto.randomUUID()}-${validated.storageFileName}`;

    await this.repo.uploadStorageFile(storagePath, file.data, validated.mimeType);

    try {
      return await this.repo.createAttachment({
        aviso_id: avisoId,
        nome_arquivo: validated.displayName,
        storage_path: storagePath,
        tamanho_bytes: validated.sizeBytes,
        mime_type: validated.mimeType,
        criado_por: userId,
      });
    } catch (dbError) {
      try {
        await this.repo.removeStorageFiles([storagePath]);
      } catch {
        // Falha no rollback de storage ignorada (trigger/cron cobrem eventual órfão)
      }
      throw dbError;
    }
  }

  /**
   * Remove um anexo individual do aviso no bucket `mural-anexos` e em `avisos_gerais_anexos`.
   * Caso o `storage_path` coincida com a coluna legada `imagem_storage_path`, limpa também os campos legados.
   */
  async deleteAttachment(avisoId: string, anexoId: string): Promise<void> {
    const notice = await this.getNoticeById(avisoId);

    const attachment = (notice.avisos_gerais_anexos || []).find((a) => a.id === anexoId);
    if (!attachment || attachment.aviso_id !== avisoId) {
      throw new AppError('ATTACHMENT_NOT_FOUND', 404, 'Anexo do aviso não encontrado.');
    }

    await this.repo.removeStorageFiles([attachment.storage_path]);
    await this.repo.deleteAttachment(anexoId);

    if (notice.imagem_storage_path && notice.imagem_storage_path === attachment.storage_path) {
      await this.repo.update(avisoId, {
        imagem_url: null,
        imagem_storage_path: null,
      });
    }
  }

  /**
   * Gera URLs assinadas temporárias (1h) para visualização/download seguro de anexo de aviso geral.
   * Apenas imagens e PDF podem usar visualização `inline`; demais tipos forçam `Content-Disposition: attachment`.
   */
  async getAttachmentDownloadUrl(
    avisoId: string,
    anexoId: string,
    disposition: 'inline' | 'attachment' = 'inline'
  ): Promise<AttachmentDownloadResponseDTO> {
    const notice = await this.getNoticeById(avisoId);

    const attachment = (notice.avisos_gerais_anexos || []).find((a) => a.id === anexoId);
    if (!attachment || attachment.aviso_id !== avisoId) {
      throw new AppError('ATTACHMENT_NOT_FOUND', 404, 'Anexo do aviso não encontrado.');
    }

    const canServeInline =
      disposition === 'inline' && isInlineSafeAttachmentMimeType(attachment.mime_type);

    if (canServeInline) {
      const [inlineUrl, forceDownloadUrl] = await Promise.all([
        this.repo.createSignedUrl(attachment.storage_path, 3600),
        this.repo.createSignedUrl(attachment.storage_path, 3600, attachment.nome_arquivo),
      ]);

      return {
        downloadUrl: inlineUrl,
        forceDownloadUrl,
        nomeArquivo: attachment.nome_arquivo,
        mimeType: attachment.mime_type,
      };
    }

    const forceDownloadUrl = await this.repo.createSignedUrl(
      attachment.storage_path,
      3600,
      attachment.nome_arquivo
    );

    return {
      downloadUrl: forceDownloadUrl,
      forceDownloadUrl,
      nomeArquivo: attachment.nome_arquivo,
      mimeType: attachment.mime_type,
    };
  }

  /**
   * Exclui um aviso pelo ID (incluindo limpeza física de todos os anexos associados) ou lança NOT_FOUND.
   */
  async deleteNotice(id: string): Promise<void> {
    const deleted = await this.repo.delete(id);

    if (!deleted) {
      throw new AppError('NOT_FOUND', 404, 'Aviso não encontrado para exclusão.');
    }
  }
}
