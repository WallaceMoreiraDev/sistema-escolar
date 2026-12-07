import { Context } from 'hono';
import {
  ActiveAnnouncementsResponseDTO,
  ApiResponse,
  CreatePlatformAnnouncementPayload,
  DismissAnnouncementResponseDTO,
  PlatformAnnouncementDTO,
  UpdatePlatformAnnouncementPayload,
} from '@shared/types';
import {
  AnnouncementIdParam,
  AnnouncementPaginationQuery,
} from '@shared/schemas/platformAnnouncementSchema';
import { PlatformAnnouncementDTOConverter } from '../dtos/platformAnnouncementDto';
import { PlatformAnnouncementRepository } from '../repositories/platformAnnouncementRepository';
import { PlatformAnnouncementService } from '../services/platformAnnouncementService';

export class PlatformAnnouncementController {
  /**
   * GET /api/admin/comunicados
   * Lista comunicados dinâmicos paginados (5 por página) para o Admin Geral.
   */
  static async listAdmin(c: Context) {
    const supabase = c.get('supabase');
    const query = (c.get('validQuery') as AnnouncementPaginationQuery) || {
      page: 1,
      limit: 5,
    };

    const repo = new PlatformAnnouncementRepository(supabase);
    const service = new PlatformAnnouncementService(repo);

    const { announcements, pagination } = await service.listAdminAnnouncements(
      query.page,
      query.limit
    );
    const dtos = PlatformAnnouncementDTOConverter.toDTOList(announcements);

    const response: ApiResponse<PlatformAnnouncementDTO[]> = {
      success: true,
      data: dtos,
      meta: {
        pagination,
      },
    };

    return c.json(response, 200);
  }

  /**
   * POST /api/admin/comunicados
   * Cria um novo banner ou modal dinâmico da plataforma (apenas ADMIN).
   */
  static async create(c: Context) {
    const supabase = c.get('supabase');
    const user = c.get('user');
    const body = c.get('validBody') as CreatePlatformAnnouncementPayload;

    const repo = new PlatformAnnouncementRepository(supabase);
    const service = new PlatformAnnouncementService(repo);

    const created = await service.createAnnouncement(user.id, body);
    const dto = PlatformAnnouncementDTOConverter.toDTO(created);

    const response: ApiResponse<PlatformAnnouncementDTO> = {
      success: true,
      data: dto,
    };

    return c.json(response, 201);
  }

  /**
   * PUT /api/admin/comunicados/:id
   * Atualiza um comunicado dinâmico existente (apenas ADMIN).
   */
  static async update(c: Context) {
    const supabase = c.get('supabase');
    const { id } = c.get('validParams') as AnnouncementIdParam;
    const body = c.get('validBody') as UpdatePlatformAnnouncementPayload;

    const repo = new PlatformAnnouncementRepository(supabase);
    const service = new PlatformAnnouncementService(repo);

    const updated = await service.updateAnnouncement(id, body);
    const dto = PlatformAnnouncementDTOConverter.toDTO(updated);

    const response: ApiResponse<PlatformAnnouncementDTO> = {
      success: true,
      data: dto,
    };

    return c.json(response, 200);
  }

  /**
   * DELETE /api/admin/comunicados/:id
   * Remove permanentemente um comunicado dinâmico (apenas ADMIN).
   */
  static async delete(c: Context) {
    const supabase = c.get('supabase');
    const { id } = c.get('validParams') as AnnouncementIdParam;

    const repo = new PlatformAnnouncementRepository(supabase);
    const service = new PlatformAnnouncementService(repo);

    await service.deleteAnnouncement(id);

    const response: ApiResponse<{ id: string }> = {
      success: true,
      data: { id },
    };

    return c.json(response, 200);
  }

  /**
   * GET /api/comunicados-ativos
   * Lista até 3 banners ativos e 1 modal elegível ainda não dispensados pelo usuário autenticado.
   */
  static async listActive(c: Context) {
    const supabase = c.get('supabase');
    const user = c.get('user');

    const repo = new PlatformAnnouncementRepository(supabase);
    const service = new PlatformAnnouncementService(repo);

    const data = await service.listActiveForUser(user.id);

    const response: ApiResponse<ActiveAnnouncementsResponseDTO> = {
      success: true,
      data,
    };

    return c.json(response, 200);
  }

  /**
   * POST /api/comunicados-ativos/:id/dispensar
   * Registra de forma idempotente a dispensa do comunicado pelo usuário autenticado.
   */
  static async dismiss(c: Context) {
    const supabase = c.get('supabase');
    const user = c.get('user');
    const { id } = c.get('validParams') as AnnouncementIdParam;

    const repo = new PlatformAnnouncementRepository(supabase);
    const service = new PlatformAnnouncementService(repo);

    const result = await service.dismissForUser(user.id, id);

    const response: ApiResponse<DismissAnnouncementResponseDTO> = {
      success: true,
      data: result,
    };

    return c.json(response, 200);
  }
}
