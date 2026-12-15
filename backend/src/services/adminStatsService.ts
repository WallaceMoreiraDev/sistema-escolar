import { AdminGrowthDTO, AdminStatsDTO } from '@shared/types/adminStats.types';
import { AdminStatsRepository } from '../repositories/adminStatsRepository';

/**
 * Camada de Serviço para Estatísticas Detalhadas do Administrador Geral.
 */
export class AdminStatsService {
  constructor(private readonly repo: AdminStatsRepository) {}

  /**
   * Consulta as estatísticas agregadas da plataforma (globais ou filtradas por turma).
   */
  async getStats(turmaId?: string): Promise<AdminStatsDTO> {
    return this.repo.getStats(turmaId);
  }

  /**
   * Consulta métricas de crescimento e série diária para um intervalo de datas.
   */
  async getGrowth(params: {
    startDate: string;
    endDate: string;
    turmaId?: string;
  }): Promise<AdminGrowthDTO> {
    return this.repo.getGrowth(params);
  }
}
