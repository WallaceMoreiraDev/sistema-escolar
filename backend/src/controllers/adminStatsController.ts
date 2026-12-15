import { Context } from 'hono';
import { ApiResponse, AdminGrowthDTO, AdminStatsDTO } from '@shared/types';
import { AdminGrowthQuery, AdminStatsQuery } from '@shared/schemas/platformAnnouncementSchema';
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

  /**
   * GET /api/admin/estatisticas/crescimento
   * Retorna métricas de crescimento e série diária no período informado (apenas ADMIN).
   */
  static async getGrowth(c: Context) {
    const supabase = c.get('supabase');
    const query = c.get('validQuery') as AdminGrowthQuery;

    const repo = new AdminStatsRepository(supabase);
    const service = new AdminStatsService(repo);

    const growth = await service.getGrowth(query);

    const response: ApiResponse<AdminGrowthDTO> = {
      success: true,
      data: growth,
    };

    return c.json(response, 200);
  }
}
