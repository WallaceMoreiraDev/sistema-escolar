/**
 * Contratos compartilhados (SSOT) para Estatísticas Detalhadas do Admin Geral.
 * Retornados por GET /api/admin/estatisticas.
 */

export interface AdminStatsPorPlataformaDTO {
  android: number;
  ios: number;
  desktop: number;
  web: number;
}

export interface AdminStatsSubgruposDTO {
  geral: number;
  turmaA: number;
  turmaB: number;
}

export interface AdminStatsResumoDTO {
  totalUsuarios: number;
  comOnboarding: number;
  vinculadosTurma: number;
  totalTurmas: number;
  ativos24h: number;
  ativos72h: number;
  ativos7d: number;
  ativos30d?: number;
  totalChecks: number;
  usuariosUsandoChecklist: number;
  usuariosComPush: number;
  dispositivosPush: number;
  usuariosPwaInstalado: number;
  porPlataforma: AdminStatsPorPlataformaDTO;
  subgrupos: AdminStatsSubgruposDTO;
}

export interface AdminStatsTurmaDTO {
  turmaId: string;
  nomeOficial: string;
  curso: string;
  ano: string;
  turno: string;
  totalAlunos: number;
  ativos7d: number;
  usuariosUsandoChecklist: number;
  usuariosComPush: number;
  usuariosPwaInstalado: number;
  eventosCriados7d: number;
  ultimoEventoEm?: string | null;
}

export interface AdminStatsDTO {
  resumo: AdminStatsResumoDTO;
  porTurma: AdminStatsTurmaDTO[];
}

export interface AdminGrowthPointDTO {
  data: string; // YYYY-MM-DD (America/Sao_Paulo)
  novosUsuarios: number;
  novosEventos: number;
  tarefasConcluidas: number;
}

export interface AdminGrowthDTO {
  startDate: string;
  endDate: string;
  totais: {
    novosUsuarios: number;
    novosEventos: number;
    tarefasConcluidas: number;
    novosAvisosMural: number;
    bloqueiosSeguranca: number;
  };
  serieDiaria: AdminGrowthPointDTO[];
}
