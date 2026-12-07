import { Context } from 'hono';
import { ApiResponse, AdminStatsDTO } from '@shared/types';
import { AdminStatsQuery } from '@shared/schemas/platformAnnouncementSchema';
import { AdminStatsRepository } from '../repositories/adminStatsRepository';
import { AdminStatsService } from '../services/adminStatsService';

export class AdminStatsController {
  /**
   * GET /api/admin/estatisticas
   * Retorna métricas agregadas de usuários, sessões, checklist, PWA e Push (apenas ADMIN).
   */
  static async getStats(c: Context) {
    const supabase = c.get('supabase');
    const query = (c.get('validQuery') as AdminStatsQuery) || {};

    const repo = new AdminStatsRepository(supabase);
    const service = new AdminStatsService(repo);

    const stats = await service.getStats(query.turmaId);

    const response: ApiResponse<AdminStatsDTO> = {
      success: true,
      data: stats,
    };

    return c.json(response, 200);
  }
}
