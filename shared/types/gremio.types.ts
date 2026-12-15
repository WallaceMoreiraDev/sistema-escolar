/**
 * Paletas curadas disponíveis para personalização do Espaço do Grêmio (Light/Dark safe).
 */
export type GremioThemeColor =
  | 'rubi'
  | 'azul'
  | 'esmeralda'
  | 'violeta'
  | 'ambar'
  | 'indigo';

/**
 * Pilar / proposta exibida nos blocos modulares do Espaço do Grêmio.
 */
export interface GremioPillarDTO {
  titulo: string;
  descricao: string;
}

/**
 * Permissões efetivas do usuário autenticado dentro do Grêmio Estudantil.
 */
export interface GremioPermissionsDTO {
  isLiderPrincipal: boolean;
  podePublicarAvisos: boolean;
  podeCriarEnquetes: boolean;
  podeEditarPerfil: boolean;
  podeGerenciarMembros: boolean;
}

/**
 * Link institucional oficial do Grêmio (ex.: Instagram, Estatuto, Formulário de Sugestões).
 */
export interface GremioLinkDTO {
  titulo: string;
  url: string;
}

/**
 * Cargo livre configurado pelo Grêmio com suas 4 permissões práticas.
 */
export interface GremioRoleDTO {
  id: string;
  gremioId: string;
  nome: string;
  ordem: number;
  podePublicarAvisos: boolean;
  podeCriarEnquetes: boolean;
  podeEditarPerfil: boolean;
  podeGerenciarMembros: boolean;
  createdAt: string; // ISO 8601 UTC
}

/**
 * Membro da diretoria do Grêmio vinculado a um cargo.
 */
export interface GremioMemberDTO {
  id: string;
  gremioId: string;
  usuarioId: string;
  nome: string;
  turmaNome: string | null;
  cargoId: string;
  cargoNome: string;
  createdAt: string; // ISO 8601 UTC
}

/**
 * DTO público e gerencial do Espaço do Grêmio Estudantil.
 */
export interface GremioProfileDTO {
  id: string;
  nome: string;
  nomeChapa: string | null;
  bio: string | null;
  ativo: boolean;
  logoUrl: string | null;
  capaUrl: string | null;
  temaCor: GremioThemeColor;
  links: GremioLinkDTO[];
  mostrarPilares: boolean;
  pilares: GremioPillarDTO[];
  mostrarDiretoria: boolean;
  mostrarOuvidoria: boolean;
  ouvidoriaTitulo: string | null;
  ouvidoriaDescricao: string | null;
  ouvidoriaUrl: string | null;
  liderPrincipalId: string | null;
  liderPrincipalNome: string | null;
  cargos: GremioRoleDTO[];
  membros: GremioMemberDTO[];
  minhasPermissoes: GremioPermissionsDTO;
  updatedAt: string; // ISO 8601 UTC
}

/**
 * Item retornado pela busca segura de usuários para nomeação ou vínculo ao Grêmio.
 */
export interface GremioUserSearchItemDTO {
  id: string;
  nome: string;
  turmaNome: string | null;
}

/**
 * Payload administrativo para ativar/desativar o Grêmio e nomear o líder principal.
 */
export interface UpdateGremioAdminPayload {
  ativo?: boolean;
  liderPrincipalId?: string | null;
}

/**
 * Payload de atualização da identidade pública do Grêmio.
 */
export interface UpdateGremioProfilePayload {
  nome: string;
  nomeChapa?: string | null;
  bio?: string | null;
  temaCor?: GremioThemeColor;
  links?: GremioLinkDTO[];
  mostrarPilares?: boolean;
  pilares?: GremioPillarDTO[];
  mostrarDiretoria?: boolean;
  mostrarOuvidoria?: boolean;
  ouvidoriaTitulo?: string | null;
  ouvidoriaDescricao?: string | null;
  ouvidoriaUrl?: string | null;
}

/**
 * Payload para criação de cargo livre no Grêmio.
 */
export interface CreateGremioRolePayload {
  nome: string;
  ordem?: number;
  podePublicarAvisos: boolean;
  podeCriarEnquetes: boolean;
  podeEditarPerfil: boolean;
  podeGerenciarMembros: boolean;
}

/**
 * Payload para atualização de cargo livre no Grêmio.
 */
export type UpdateGremioRolePayload = CreateGremioRolePayload;

/**
 * Payload para adicionar membro ao Grêmio com um cargo.
 */
export interface AddGremioMemberPayload {
  usuarioId: string;
  cargoId: string;
}

/**
 * Payload para atualizar o cargo de um membro do Grêmio.
 */
export interface UpdateGremioMemberPayload {
  cargoId: string;
}
