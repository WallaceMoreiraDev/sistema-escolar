import { Context } from 'hono';
import { NoticeRepository } from '../repositories/noticeRepository';
import { NoticeService } from '../services/noticeService';
import { NoticeAttachmentDTOConverter, NoticeDTOConverter } from '../dtos/noticeDto';
import { ModerationService } from '../services/moderationService';
import { PushDispatcherService } from '../services/pushDispatcherService';
import { validateEnv } from '../env';
import { AppError } from '../utils/AppError';
import {
  ApiResponse,
  AttachmentDownloadResponseDTO,
  NoticeAttachmentDTO,
  NoticeDTO,
  CreateNoticePayload,
  UpdateNoticePayload,
} from '@shared/types';
import {
  NoticeAttachmentParam,
  NoticeIdParam,
  NoticePaginationQuery,
} from '@shared/schemas/noticeSchema';
import { AttachmentDownloadQuery } from '@shared/schemas/attachmentSchema';
import { isExtensionCompatibleWithMime } from '@shared/constants/attachments';
import { assertSafeMultipartContentLength } from '../utils/fileSecurity';

export class NoticeController {
  /**
   * GET /api/avisos
   * Lista avisos gerais paginados (5 por página).
   */
  static async list(c: Context) {
    const supabase = c.get('supabase');
    const query = (c.get('validQuery') as NoticePaginationQuery) || { page: 1 };

    const repo = new NoticeRepository(supabase);
    const service = new NoticeService(repo);

    const { notices, pagination } = await service.listNotices(
      query.page,
      query.origem || 'todos'
    );
    const dtos = NoticeDTOConverter.toDTOList(notices);

    const response: ApiResponse<NoticeDTO[]> = {
      success: true,
      data: dtos,
      meta: {
        pagination,
      },
    };

    return c.json(response, 200);
  }

  /**
   * GET /api/avisos/:id
   * Obtém detalhes de um aviso específico.
   */
  static async getById(c: Context) {
    const supabase = c.get('supabase');
    const { id } = c.get('validParams') as NoticeIdParam;

    const repo = new NoticeRepository(supabase);
    const service = new NoticeService(repo);

    const notice = await service.getNoticeById(id);
    const dto = NoticeDTOConverter.toDTO(notice);

    const response: ApiResponse<NoticeDTO> = {
      success: true,
      data: dto,
    };

    return c.json(response, 200);
  }

  /**
   * POST /api/avisos
   * Cria um novo aviso geral (apenas ADMIN).
   */
  static async create(c: Context) {
    const supabase = c.get('supabase');
    const user = c.get('user');
    const body = c.get('validBody') as CreateNoticePayload;

    const env = validateEnv(c.env);
    const moderation = new ModerationService(env.GEMINI_API_KEY);
    const repo = new NoticeRepository(supabase);
    const service = new NoticeService(repo, moderation);

    const created = await service.createNotice(body);
    const dto = NoticeDTOConverter.toDTO(created);

    // Disparo assíncrono não-bloqueante de Web Push (jamais pode impactar a criação do aviso)
    const dispatcher = PushDispatcherService.fromEnv(env);
    if (dispatcher) {
      const dispatchTask = dispatcher
        .dispatchNewNoticeNotification(
          {
            id: created.id,
            titulo: created.titulo,
            mensagem: created.mensagem,
            remetente: created.remetente,
            badge_destaque: created.badge_destaque,
          },
          user.id
        )
        .then((stats) => {
          console.info(
            JSON.stringify({
              event: 'push_new_notice_dispatched',
              sentCount: stats.sentCount,
              expiredRemovedCount: stats.expiredRemovedCount,
              failedCount: stats.failedCount,
            })
          );
        })
        .catch((error) => {
          console.error(
            JSON.stringify({
              event: 'push_new_notice_failed',
              errorName: error instanceof Error ? error.name : 'UnknownError',
            })
          );
        });

      try {
        c.executionCtx.waitUntil(dispatchTask);
      } catch {
        void dispatchTask;
      }
    }

    const response: ApiResponse<NoticeDTO> = {
      success: true,
      data: dto,
    };

    return c.json(response, 201);
  }

  /**
   * PUT /api/avisos/:id
   * Atualiza um aviso geral existente (apenas ADMIN).
   */
  static async update(c: Context) {
    const supabase = c.get('supabase');
    const { id } = c.get('validParams') as NoticeIdParam;
    const body = c.get('validBody') as UpdateNoticePayload;

    const env = validateEnv(c.env);
    const moderation = new ModerationService(env.GEMINI_API_KEY);
    const repo = new NoticeRepository(supabase);
    const service = new NoticeService(repo, moderation);

    const updated = await service.updateNotice(id, body);
    const dto = NoticeDTOConverter.toDTO(updated);

    const response: ApiResponse<NoticeDTO> = {
      success: true,
      data: dto,
    };

    return c.json(response, 200);
  }

  /**
   * POST /api/avisos/:id/imagem
   * Upload legado de imagem de destaque do aviso (apenas ADMIN, mantido para zero downtime).
   */
  static async uploadImage(c: Context) {
    const supabase = c.get('supabase');
    const { id } = c.get('validParams') as NoticeIdParam;

    assertSafeMultipartContentLength(c.req.header('content-length'));

    const formData = await c.req.formData();
    const file = formData.get('file') || formData.get('imagem');

    if (!file || typeof file === 'string' || !(file instanceof File)) {
      throw new AppError(
        'VALIDATION_ERROR',
        400,
        'Nenhum arquivo válido enviado. Utilize o campo "file" ou "imagem" em multipart/form-data.'
      );
    }

    if (!isExtensionCompatibleWithMime(file.name, file.type)) {
      throw new AppError(
        'VALIDATION_ERROR',
        400,
        'Extensão de imagem incompatível com o tipo de conteúdo.'
      );
    }

    const repo = new NoticeRepository(supabase);
    const service = new NoticeService(repo);

    const arrayBuffer = await file.arrayBuffer();
    const updated = await service.uploadNoticeImage(id, {
      name: file.name,
      size: file.size,
      type: file.type,
      data: arrayBuffer,
    });

    const dto = NoticeDTOConverter.toDTO(updated);

    const response: ApiResponse<NoticeDTO> = {
      success: true,
      data: dto,
    };

    return c.json(response, 200);
  }

  /**
   * DELETE /api/avisos/:id/imagem
   * Remoção legada da imagem de destaque do aviso (apenas ADMIN, mantida para zero downtime).
   */
  static async removeImage(c: Context) {
    const supabase = c.get('supabase');
    const { id } = c.get('validParams') as NoticeIdParam;

    const repo = new NoticeRepository(supabase);
    const service = new NoticeService(repo);

    const updated = await service.removeNoticeImage(id);
    const dto = NoticeDTOConverter.toDTO(updated);

    const response: ApiResponse<NoticeDTO> = {
      success: true,
      data: dto,
    };

    return c.json(response, 200);
  }

  /**
   * POST /api/avisos/:id/anexos
   * Upload de anexo físico para um aviso geral via multipart/form-data (apenas ADMIN, máx 5 MB).
   */
  static async uploadAttachment(c: Context) {
    const supabase = c.get('supabase');
    const user = c.get('user');
    const { id } = c.get('validParams') as NoticeIdParam;

    assertSafeMultipartContentLength(c.req.header('content-length'));

    const formData = await c.req.formData();
    const file = formData.get('file') || formData.get('anexo');

    if (!file || typeof file === 'string' || !(file instanceof File)) {
      throw new AppError(
        'VALIDATION_ERROR',
        400,
        'Nenhum arquivo válido enviado. Utilize o campo "file" em multipart/form-data.'
      );
    }

    if (!isExtensionCompatibleWithMime(file.name, file.type)) {
      throw new AppError(
        'VALIDATION_ERROR',
        400,
        'Extensão de arquivo incompatível com o tipo de conteúdo declarado.'
      );
    }

    const repo = new NoticeRepository(supabase);
    const service = new NoticeService(repo);

    const arrayBuffer = await file.arrayBuffer();
    const rawAttachment = await service.uploadAttachment(user.id, id, {
      name: file.name,
      size: file.size,
      type: file.type,
      data: arrayBuffer,
    });

    const dto = NoticeAttachmentDTOConverter.toDTO(rawAttachment);

    const response: ApiResponse<NoticeAttachmentDTO> = {
      success: true,
      data: dto,
    };

    return c.json(response, 201);
  }

  /**
   * DELETE /api/avisos/:id/anexos/:anexoId
   * Remove um anexo individual de um aviso geral (apenas ADMIN).
   */
  static async deleteAttachment(c: Context) {
    const supabase = c.get('supabase');
    const { id, anexoId } = c.get('validParams') as NoticeAttachmentParam;

    const repo = new NoticeRepository(supabase);
    const service = new NoticeService(repo);

    await service.deleteAttachment(id, anexoId);

    const response: ApiResponse<{ message: string }> = {
      success: true,
      data: {
        message: 'Anexo excluído com sucesso.',
      },
    };

    return c.json(response, 200);
  }

  /**
   * GET /api/avisos/:id/anexos/:anexoId/download
   * Gera URLs assinadas temporárias (1h) para visualização inline ou download forçado do anexo.
   */
  static async getAttachmentDownloadUrl(c: Context) {
    const supabase = c.get('supabase');
    const { id, anexoId } = c.get('validParams') as NoticeAttachmentParam;
    const query = (c.get('validQuery') as AttachmentDownloadQuery) || { disposition: 'inline' };

    const repo = new NoticeRepository(supabase);
    const service = new NoticeService(repo);

    const downloadData = await service.getAttachmentDownloadUrl(id, anexoId, query.disposition);

    const response: ApiResponse<AttachmentDownloadResponseDTO> = {
      success: true,
      data: downloadData,
    };

    return c.json(response, 200);
  }

  /**
   * DELETE /api/avisos/:id
   * Exclui um aviso geral e todos os seus anexos no Storage (apenas ADMIN).
   */
  static async delete(c: Context) {
    const supabase = c.get('supabase');
    const { id } = c.get('validParams') as NoticeIdParam;

    const repo = new NoticeRepository(supabase);
    const service = new NoticeService(repo);

    await service.deleteNotice(id);

    const response: ApiResponse<{ id: string }> = {
      success: true,
      data: { id },
    };

    return c.json(response, 200);
  }
}
