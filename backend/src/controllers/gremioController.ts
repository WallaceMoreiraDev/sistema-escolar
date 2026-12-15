import { Context } from 'hono';
import {
  AddGremioMemberPayload,
  ApiResponse,
  CreateGremioRolePayload,
  GremioMemberDTO,
  GremioProfileDTO,
  GremioRoleDTO,
  GremioUserSearchItemDTO,
  NoticeDTO,
  UpdateGremioAdminPayload,
  UpdateGremioMemberPayload,
  UpdateGremioProfilePayload,
  UpdateGremioRolePayload,
} from '@shared/types';
import {
  CreateGremioNoticeInput,
  GremioEntityIdParam,
  SearchGremioUsersQuery,
} from '@shared/schemas/gremioSchema';
import { MAX_ATTACHMENT_BYTES } from '@shared/constants/attachments';
import { GremioRepository } from '../repositories/gremioRepository';
import { NoticeRepository } from '../repositories/noticeRepository';
import { GremioService } from '../services/gremioService';
import { ModerationService } from '../services/moderationService';
import { PushDispatcherService } from '../services/pushDispatcherService';
import { NoticeDTOConverter } from '../dtos/noticeDto';
import { validateEnv } from '../env';
import { AppError } from '../utils/AppError';
import { assertSafeMultipartContentLength } from '../utils/fileSecurity';

export class GremioController {
  /**
   * GET /api/gremio
   */
  static async getProfile(c: Context) {
    const supabase = c.get('supabase');
    const user = c.get('user');

    const repo = new GremioRepository(supabase);
    const service = new GremioService(repo);
    const profile = await service.getGremioProfile(user.id, user.role);

    const response: ApiResponse<GremioProfileDTO> = {
      success: true,
      data: profile,
    };
    return c.json(response, 200);
  }

  /**
   * PATCH /api/admin/gremio (ADMIN)
   */
  static async updateAdminConfig(c: Context) {
    const supabase = c.get('supabase');
    const user = c.get('user');
    const body = c.get('validBody') as UpdateGremioAdminPayload;

    const repo = new GremioRepository(supabase);
    const service = new GremioService(repo);
    const profile = await service.updateAdminConfig(body, user.id, user.role);

    const response: ApiResponse<GremioProfileDTO> = {
      success: true,
      data: profile,
    };
    return c.json(response, 200);
  }

  /**
   * PUT /api/gremio/perfil
   */
  static async updateProfile(c: Context) {
    const supabase = c.get('supabase');
    const user = c.get('user');
    const body = c.get('validBody') as UpdateGremioProfilePayload;

    const env = validateEnv(c.env);
    const repo = new GremioRepository(supabase);
    const moderation = new ModerationService(env.GEMINI_API_KEY);
    const service = new GremioService(repo, undefined, moderation);

    const profile = await service.updateProfile(body, user.id, user.role);

    const response: ApiResponse<GremioProfileDTO> = {
      success: true,
      data: profile,
    };
    return c.json(response, 200);
  }

  /**
   * POST /api/gremio/logo
   */
  static async uploadLogo(c: Context) {
    assertSafeMultipartContentLength(c.req.header('content-length'));

    const supabase = c.get('supabase');
    const user = c.get('user');
    const formData = await c.req.parseBody();
    const fileCandidate = formData['file'] ?? formData['logo'];

    if (!(fileCandidate instanceof File)) {
      throw new AppError('VALIDATION_ERROR', 400, 'Arquivo da logo não enviado.');
    }

    const arrayBuffer = await fileCandidate.arrayBuffer();
    const repo = new GremioRepository(supabase);
    const service = new GremioService(repo);

    const profile = await service.uploadLogo(
      {
        data: arrayBuffer,
        name: fileCandidate.name || 'logo.png',
        type: fileCandidate.type || 'application/octet-stream',
        size: fileCandidate.size,
      },
      user.id,
      user.role
    );

    const response: ApiResponse<GremioProfileDTO> = {
      success: true,
      data: profile,
    };
    return c.json(response, 200);
  }

  /**
   * DELETE /api/gremio/logo
   */
  static async removeLogo(c: Context) {
    const supabase = c.get('supabase');
    const user = c.get('user');

    const repo = new GremioRepository(supabase);
    const service = new GremioService(repo);
    const profile = await service.removeLogo(user.id, user.role);

    const response: ApiResponse<GremioProfileDTO> = {
      success: true,
      data: profile,
    };
    return c.json(response, 200);
  }

  /**
   * POST /api/gremio/capa
   */
  static async uploadCover(c: Context) {
    assertSafeMultipartContentLength(c.req.header('content-length'));

    const supabase = c.get('supabase');
    const user = c.get('user');
    const formData = await c.req.parseBody();
    const fileCandidate = formData['file'] ?? formData['capa'];

    if (!(fileCandidate instanceof File)) {
      throw new AppError('VALIDATION_ERROR', 400, 'Arquivo da capa não enviado.');
    }

    const arrayBuffer = await fileCandidate.arrayBuffer();
    const repo = new GremioRepository(supabase);
    const service = new GremioService(repo);

    const profile = await service.uploadCover(
      {
        data: arrayBuffer,
        name: fileCandidate.name || 'capa.png',
        type: fileCandidate.type || 'application/octet-stream',
        size: fileCandidate.size,
      },
      user.id,
      user.role
    );

    const response: ApiResponse<GremioProfileDTO> = {
      success: true,
      data: profile,
    };
    return c.json(response, 200);
  }

  /**
   * DELETE /api/gremio/capa
   */
  static async removeCover(c: Context) {
    const supabase = c.get('supabase');
    const user = c.get('user');

    const repo = new GremioRepository(supabase);
    const service = new GremioService(repo);
    const profile = await service.removeCover(user.id, user.role);

    const response: ApiResponse<GremioProfileDTO> = {
      success: true,
      data: profile,
    };
    return c.json(response, 200);
  }

  /**
   * POST /api/gremio/cargos
   */
  static async createRole(c: Context) {
    const supabase = c.get('supabase');
    const body = c.get('validBody') as CreateGremioRolePayload;

    const env = validateEnv(c.env);
    const repo = new GremioRepository(supabase);
    const moderation = new ModerationService(env.GEMINI_API_KEY);
    const service = new GremioService(repo, undefined, moderation);

    const role = await service.createRole(body);

    const response: ApiResponse<GremioRoleDTO> = {
      success: true,
      data: role,
    };
    return c.json(response, 201);
  }

  /**
   * PUT /api/gremio/cargos/:id
   */
  static async updateRole(c: Context) {
    const supabase = c.get('supabase');
    const { id } = c.get('validParams') as GremioEntityIdParam;
    const body = c.get('validBody') as UpdateGremioRolePayload;

    const env = validateEnv(c.env);
    const repo = new GremioRepository(supabase);
    const moderation = new ModerationService(env.GEMINI_API_KEY);
    const service = new GremioService(repo, undefined, moderation);

    const role = await service.updateRole(id, body);

    const response: ApiResponse<GremioRoleDTO> = {
      success: true,
      data: role,
    };
    return c.json(response, 200);
  }

  /**
   * DELETE /api/gremio/cargos/:id
   */
  static async deleteRole(c: Context) {
    const supabase = c.get('supabase');
    const { id } = c.get('validParams') as GremioEntityIdParam;

    const repo = new GremioRepository(supabase);
    const service = new GremioService(repo);
    await service.deleteRole(id);

    const response: ApiResponse<{ deleted: boolean }> = {
      success: true,
      data: { deleted: true },
    };
    return c.json(response, 200);
  }

  /**
   * GET /api/gremio/usuarios/buscar?q=...
   */
  static async searchUsers(c: Context) {
    const supabase = c.get('supabase');
    const { q } = c.get('validQuery') as SearchGremioUsersQuery;

    const repo = new GremioRepository(supabase);
    const service = new GremioService(repo);
    const users = await service.searchUsers(q);

    const response: ApiResponse<GremioUserSearchItemDTO[]> = {
      success: true,
      data: users,
    };
    return c.json(response, 200);
  }

  /**
   * POST /api/gremio/membros
   */
  static async addMember(c: Context) {
    const supabase = c.get('supabase');
    const body = c.get('validBody') as AddGremioMemberPayload;

    const repo = new GremioRepository(supabase);
    const service = new GremioService(repo);
    const member = await service.addMember(body);

    const response: ApiResponse<GremioMemberDTO> = {
      success: true,
      data: member,
    };
    return c.json(response, 201);
  }

  /**
   * PATCH /api/gremio/membros/:id
   */
  static async updateMember(c: Context) {
    const supabase = c.get('supabase');
    const { id } = c.get('validParams') as GremioEntityIdParam;
    const body = c.get('validBody') as UpdateGremioMemberPayload;

    const repo = new GremioRepository(supabase);
    const service = new GremioService(repo);
    const member = await service.updateMember(id, body);

    const response: ApiResponse<GremioMemberDTO> = {
      success: true,
      data: member,
    };
    return c.json(response, 200);
  }

  /**
   * DELETE /api/gremio/membros/:id
   */
  static async removeMember(c: Context) {
    const supabase = c.get('supabase');
    const { id } = c.get('validParams') as GremioEntityIdParam;

    const repo = new GremioRepository(supabase);
    const service = new GremioService(repo);
    await service.removeMember(id);

    const response: ApiResponse<{ removed: boolean }> = {
      success: true,
      data: { removed: true },
    };
    return c.json(response, 200);
  }

  /**
   * POST /api/gremio/avisos
   */
  static async createNotice(c: Context) {
    const supabase = c.get('supabase');
    const user = c.get('user');
    const body = c.get('validBody') as CreateGremioNoticeInput;

    const env = validateEnv(c.env);
    const repo = new GremioRepository(supabase);
    const noticeRepo = new NoticeRepository(supabase);
    const moderation = new ModerationService(env.GEMINI_API_KEY);
    const service = new GremioService(repo, noticeRepo, moderation);

    const created = await service.createGremioNotice(body);
    const dto = NoticeDTOConverter.toDTO(created);

    // Disparo assíncrono não-bloqueante de Web Push + Inbox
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
        .catch((error) => {
          console.error(
            JSON.stringify({
              event: 'push_gremio_notice_failed',
              errorName: error instanceof Error ? error.name : 'UnknownError',
            })
          );
        });

      const executionCtx = c.executionCtx;
      if (executionCtx && typeof executionCtx.waitUntil === 'function') {
        executionCtx.waitUntil(dispatchTask);
      }
    }

    const response: ApiResponse<NoticeDTO> = {
      success: true,
      data: dto,
    };
    return c.json(response, 201);
  }

  /**
   * DELETE /api/gremio/avisos/:id
   */
  static async deleteNotice(c: Context) {
    const supabase = c.get('supabase');
    const { id } = c.get('validParams') as GremioEntityIdParam;

    const repo = new GremioRepository(supabase);
    const noticeRepo = new NoticeRepository(supabase);
    const service = new GremioService(repo, noticeRepo);

    await service.deleteGremioNotice(id);

    const response: ApiResponse<{ deleted: boolean }> = {
      success: true,
      data: { deleted: true },
    };
    return c.json(response, 200);
  }
}
