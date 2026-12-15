import { Context } from 'hono';
import {
  ApiResponse,
  SecurityIncidentDTO,
  SystemDiagnosticsDTO,
} from '@shared/types';
import { ListSecurityIncidentsQuery } from '@shared/schemas/systemHealthSchema';
import { validateEnv } from '../env';
import { SystemDiagnosticsService } from '../services/systemDiagnosticsService';

export class AdminSystemController {
  /**
   * POST /api/admin/sistema/diagnostico
   * Executa diagnóstico ao vivo dos serviços críticos (Banco, IA Gemini, Storage e Web Push).
   */
  static async runDiagnostics(c: Context) {
    const supabase = c.get('supabase');
    const env = validateEnv(c.env);

    const diagnostics = await SystemDiagnosticsService.runDiagnostics(supabase, env);

    const response: ApiResponse<SystemDiagnosticsDTO> = {
      success: true,
      data: diagnostics,
    };

    return c.json(response, 200);
  }

  /**
   * GET /api/admin/sistema/incidentes
   * Lista os incidentes de segurança e bloqueios registrados (paginado, 5/página).
   */
  static async listIncidents(c: Context) {
    const supabase = c.get('supabase');
    const query = c.get('validQuery') as ListSecurityIncidentsQuery;

    const result = await SystemDiagnosticsService.listIncidents(supabase, query);

    const response: ApiResponse<SecurityIncidentDTO[]> = {
      success: true,
      data: result.items,
      meta: {
        pagination: result.pagination,
      },
    };

    return c.json(response, 200);
  }
}
