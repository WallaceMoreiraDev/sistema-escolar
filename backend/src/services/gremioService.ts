import {
  AddGremioMemberPayload,
  CreateGremioRolePayload,
  GremioLinkDTO,
  GremioMemberDTO,
  GremioPermissionsDTO,
  GremioPillarDTO,
  GremioProfileDTO,
  GremioRoleDTO,
  GremioThemeColor,
  GremioUserSearchItemDTO,
  UpdateGremioAdminPayload,
  UpdateGremioMemberPayload,
  UpdateGremioProfilePayload,
  UpdateGremioRolePayload,
} from '@shared/types';
import { CreateGremioNoticeInput } from '@shared/schemas/gremioSchema';
import { Json } from '@shared/types/database.types';
import { AllowedAttachmentMimeType } from '@shared/constants/attachments';
import {
  GremioRepository,
  RawGremioFull,
  RawGremioMemberWithRelations,
  RawGremioRoleRow,
} from '../repositories/gremioRepository';
import { NoticeRepository } from '../repositories/noticeRepository';
import { RawNoticeWithAttachments } from '../dtos/noticeDto';
import { ModerationService } from './moderationService';
import { AttachmentFilePayload, validateAttachmentSecurity } from '../utils/fileSecurity';
import { AppError } from '../utils/AppError';

const ALLOWED_LOGO_MIME_TYPES: readonly AllowedAttachmentMimeType[] = [
  'image/jpeg',
  'image/png',
  'image/webp',
];

function parseLinks(rawLinks: Json): GremioLinkDTO[] {
  if (Array.isArray(rawLinks)) {
    return rawLinks as unknown as GremioLinkDTO[];
  }
  if (typeof rawLinks === 'string') {
    try {
      const parsed = JSON.parse(rawLinks);
      return Array.isArray(parsed) ? (parsed as GremioLinkDTO[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function parsePillars(rawPillars: Json): GremioPillarDTO[] {
  if (Array.isArray(rawPillars)) {
    return rawPillars as unknown as GremioPillarDTO[];
  }
  if (typeof rawPillars === 'string') {
    try {
      const parsed = JSON.parse(rawPillars);
      return Array.isArray(parsed) ? (parsed as GremioPillarDTO[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

const VALID_THEME_COLORS: readonly GremioThemeColor[] = [
  'rubi',
  'azul',
  'esmeralda',
  'violeta',
  'ambar',
  'indigo',
];

function parseThemeColor(raw: string | null | undefined): GremioThemeColor {
  if (raw && (VALID_THEME_COLORS as readonly string[]).includes(raw)) {
    return raw as GremioThemeColor;
  }
  return 'rubi';
}

function mapRoleToDTO(raw: RawGremioRoleRow): GremioRoleDTO {
  return {
    id: raw.id,
    gremioId: raw.gremio_id,
    nome: raw.nome,
    ordem: raw.ordem,
    podePublicarAvisos: raw.pode_publicar_avisos,
    podeCriarEnquetes: raw.pode_criar_enquetes,
    podeEditarPerfil: raw.pode_editar_perfil,
    podeGerenciarMembros: raw.pode_gerenciar_membros,
    createdAt: raw.created_at,
  };
}

function mapMemberToDTO(raw: RawGremioMemberWithRelations): GremioMemberDTO {
  return {
    id: raw.id,
    gremioId: raw.gremio_id,
    usuarioId: raw.usuario_id,
    nome: raw.usuario?.nome || 'Estudante',
    turmaNome: raw.usuario?.turma?.nome_oficial ?? null,
    cargoId: raw.cargo_id,
    cargoNome: raw.cargo?.nome || 'Membro',
    createdAt: raw.created_at,
  };
}

export class GremioService {
  constructor(
    private readonly repo: GremioRepository,
    private readonly noticeRepo?: NoticeRepository,
    private readonly moderationService: ModerationService = new ModerationService()
  ) {}

  private async resolvePrimaryOrThrow(): Promise<RawGremioFull> {
    const gremio = await this.repo.findPrimaryGremio();
    if (!gremio) {
      throw new AppError('NOT_FOUND', 404, 'Grêmio estudantil não configurado.');
    }
    return gremio;
  }

  private async assertPermission(
    gremioId: string,
    permissao: 'avisos' | 'enquetes' | 'perfil' | 'membros'
  ): Promise<void> {
    const allowed = await this.repo.checkUserPermission(gremioId, permissao);
    if (!allowed) {
      throw new AppError('FORBIDDEN', 403, 'Você não tem permissão para esta ação no Grêmio.');
    }
  }

  private computePermissions(
    gremio: RawGremioFull,
    userId: string,
    userRole: string,
    roles: RawGremioRoleRow[],
    members: RawGremioMemberWithRelations[]
  ): GremioPermissionsDTO {
    const isAdmin = userRole === 'ADMIN';
    const isLiderPrincipal = gremio.lider_principal_id === userId;

    if (isAdmin || isLiderPrincipal) {
      return {
        isLiderPrincipal,
        podePublicarAvisos: true,
        podeCriarEnquetes: true,
        podeEditarPerfil: true,
        podeGerenciarMembros: true,
      };
    }

    const membership = members.find((m) => m.usuario_id === userId);
    const memberRole = membership ? roles.find((r) => r.id === membership.cargo_id) : undefined;

    return {
      isLiderPrincipal: false,
      podePublicarAvisos: Boolean(memberRole?.pode_publicar_avisos),
      podeCriarEnquetes: Boolean(memberRole?.pode_criar_enquetes),
      podeEditarPerfil: Boolean(memberRole?.pode_editar_perfil),
      podeGerenciarMembros: Boolean(memberRole?.pode_gerenciar_membros),
    };
  }

  async getGremioProfile(userId: string, userRole: string): Promise<GremioProfileDTO> {
    const gremio = await this.resolvePrimaryOrThrow();
    const [roles, members, signedLogoUrl, signedCoverUrl] = await Promise.all([
      this.repo.listRoles(gremio.id),
      this.repo.listMembers(gremio.id),
      gremio.logo_storage_path
        ? this.repo.createSignedLogoUrl(gremio.logo_storage_path, 86400)
        : Promise.resolve(gremio.logo_url),
      gremio.capa_storage_path
        ? this.repo.createSignedLogoUrl(gremio.capa_storage_path, 86400)
        : Promise.resolve(gremio.capa_url),
    ]);

    const sortedMembers = [...members].sort((a, b) => {
      const ordemA = a.cargo?.ordem ?? 999;
      const ordemB = b.cargo?.ordem ?? 999;
      if (ordemA !== ordemB) return ordemA - ordemB;
      return a.created_at.localeCompare(b.created_at);
    });

    return {
      id: gremio.id,
      nome: gremio.nome,
      nomeChapa: gremio.nome_chapa,
      bio: gremio.bio,
      ativo: gremio.ativo,
      logoUrl: signedLogoUrl ?? gremio.logo_url ?? null,
      capaUrl: signedCoverUrl ?? gremio.capa_url ?? null,
      temaCor: parseThemeColor(gremio.tema_cor),
      links: parseLinks(gremio.links),
      mostrarPilares: gremio.mostrar_pilares,
      pilares: parsePillars(gremio.pilares),
      mostrarDiretoria: gremio.mostrar_diretoria,
      mostrarOuvidoria: gremio.mostrar_ouvidoria,
      ouvidoriaTitulo: gremio.ouvidoria_titulo,
      ouvidoriaDescricao: gremio.ouvidoria_descricao,
      ouvidoriaUrl: gremio.ouvidoria_url,
      liderPrincipalId: gremio.lider_principal_id,
      liderPrincipalNome: gremio.lider?.nome ?? null,
      cargos: roles.map(mapRoleToDTO),
      membros: sortedMembers.map(mapMemberToDTO),
      minhasPermissoes: this.computePermissions(gremio, userId, userRole, roles, members),
      updatedAt: gremio.updated_at,
    };
  }

  async updateAdminConfig(
    payload: UpdateGremioAdminPayload,
    userId: string,
    userRole: string
  ): Promise<GremioProfileDTO> {
    const gremio = await this.resolvePrimaryOrThrow();
    const updateData: { ativo?: boolean; lider_principal_id?: string | null } = {};

    if (payload.ativo !== undefined) {
      updateData.ativo = payload.ativo;
    }
    if (payload.liderPrincipalId !== undefined) {
      updateData.lider_principal_id = payload.liderPrincipalId;
    }

    await this.repo.updateGremio(gremio.id, updateData);
    return this.getGremioProfile(userId, userRole);
  }

  async updateProfile(
    payload: UpdateGremioProfilePayload,
    userId: string,
    userRole: string
  ): Promise<GremioProfileDTO> {
    const gremio = await this.resolvePrimaryOrThrow();
    await this.assertPermission(gremio.id, 'perfil');

    const textToModerate = [
      payload.nome,
      payload.nomeChapa || '',
      payload.bio || '',
      payload.ouvidoriaTitulo || '',
      payload.ouvidoriaDescricao || '',
      payload.ouvidoriaUrl || '',
      ...(payload.links || []).map((l) => `${l.titulo} ${l.url}`),
      ...(payload.pilares || []).map((p) => `${p.titulo} ${p.descricao}`),
    ]
      .filter(Boolean)
      .join(' ');

    await this.moderationService.validate(textToModerate);

    await this.repo.updateGremio(gremio.id, {
      nome: payload.nome,
      nome_chapa: payload.nomeChapa ?? null,
      bio: payload.bio ?? null,
      ...(payload.temaCor ? { tema_cor: payload.temaCor } : {}),
      links: (payload.links || []) as unknown as NonNullable<Json>,
      ...(payload.mostrarPilares !== undefined ? { mostrar_pilares: payload.mostrarPilares } : {}),
      ...(payload.pilares !== undefined
        ? { pilares: payload.pilares as unknown as NonNullable<Json> }
        : {}),
      ...(payload.mostrarDiretoria !== undefined
        ? { mostrar_diretoria: payload.mostrarDiretoria }
        : {}),
      ...(payload.mostrarOuvidoria !== undefined
        ? { mostrar_ouvidoria: payload.mostrarOuvidoria }
        : {}),
      ...(payload.ouvidoriaTitulo !== undefined
        ? { ouvidoria_titulo: payload.ouvidoriaTitulo ?? null }
        : {}),
      ...(payload.ouvidoriaDescricao !== undefined
        ? { ouvidoria_descricao: payload.ouvidoriaDescricao ?? null }
        : {}),
      ...(payload.ouvidoriaUrl !== undefined
        ? { ouvidoria_url: payload.ouvidoriaUrl ?? null }
        : {}),
    });

    return this.getGremioProfile(userId, userRole);
  }

  async uploadLogo(
    file: AttachmentFilePayload,
    userId: string,
    userRole: string
  ): Promise<GremioProfileDTO> {
    const gremio = await this.resolvePrimaryOrThrow();
    await this.assertPermission(gremio.id, 'perfil');

    const { storageFileName, mimeType } = validateAttachmentSecurity(
      file,
      ALLOWED_LOGO_MIME_TYPES
    );

    const storagePath = `gremio/${gremio.id}/logo-${Date.now()}-${storageFileName}`;

    await this.repo.uploadLogoFile(storagePath, file.data, mimeType);

    const oldStoragePath = gremio.logo_storage_path;
    const signedUrl = await this.repo.createSignedLogoUrl(storagePath, 86400);

    await this.repo.updateGremio(gremio.id, {
      logo_storage_path: storagePath,
      logo_url: signedUrl,
    });

    if (oldStoragePath && oldStoragePath !== storagePath) {
      try {
        await this.repo.removeLogoFile(oldStoragePath);
      } catch {
        // Falha não-crítica na remoção de logo antiga
      }
    }

    return this.getGremioProfile(userId, userRole);
  }

  async removeLogo(userId: string, userRole: string): Promise<GremioProfileDTO> {
    const gremio = await this.resolvePrimaryOrThrow();
    await this.assertPermission(gremio.id, 'perfil');

    if (gremio.logo_storage_path) {
      try {
        await this.repo.removeLogoFile(gremio.logo_storage_path);
      } catch {
        // Ignora erro se objeto já não existir
      }
    }

    await this.repo.updateGremio(gremio.id, {
      logo_storage_path: null,
      logo_url: null,
    });

    return this.getGremioProfile(userId, userRole);
  }

  async uploadCover(
    file: AttachmentFilePayload,
    userId: string,
    userRole: string
  ): Promise<GremioProfileDTO> {
    const gremio = await this.resolvePrimaryOrThrow();
    await this.assertPermission(gremio.id, 'perfil');

    const { storageFileName, mimeType } = validateAttachmentSecurity(
      file,
      ALLOWED_LOGO_MIME_TYPES
    );

    const storagePath = `gremio/${gremio.id}/capa-${Date.now()}-${storageFileName}`;

    await this.repo.uploadLogoFile(storagePath, file.data, mimeType);

    const oldStoragePath = gremio.capa_storage_path;
    const signedUrl = await this.repo.createSignedLogoUrl(storagePath, 86400);

    await this.repo.updateGremio(gremio.id, {
      capa_storage_path: storagePath,
      capa_url: signedUrl,
    });

    if (oldStoragePath && oldStoragePath !== storagePath) {
      try {
        await this.repo.removeLogoFile(oldStoragePath);
      } catch {
        // Falha não-crítica na remoção de capa antiga
      }
    }

    return this.getGremioProfile(userId, userRole);
  }

  async removeCover(userId: string, userRole: string): Promise<GremioProfileDTO> {
    const gremio = await this.resolvePrimaryOrThrow();
    await this.assertPermission(gremio.id, 'perfil');

    if (gremio.capa_storage_path) {
      try {
        await this.repo.removeLogoFile(gremio.capa_storage_path);
      } catch {
        // Ignora erro se objeto já não existir
      }
    }

    await this.repo.updateGremio(gremio.id, {
      capa_storage_path: null,
      capa_url: null,
    });

    return this.getGremioProfile(userId, userRole);
  }

  async createRole(payload: CreateGremioRolePayload): Promise<GremioRoleDTO> {
    const gremio = await this.resolvePrimaryOrThrow();
    await this.assertPermission(gremio.id, 'membros');

    await this.moderationService.validate(payload.nome);

    const created = await this.repo.createRole({
      gremio_id: gremio.id,
      nome: payload.nome,
      ordem: payload.ordem ?? 0,
      pode_publicar_avisos: payload.podePublicarAvisos,
      pode_criar_enquetes: payload.podeCriarEnquetes,
      pode_editar_perfil: payload.podeEditarPerfil,
      pode_gerenciar_membros: payload.podeGerenciarMembros,
    });

    return mapRoleToDTO(created);
  }

  async updateRole(roleId: string, payload: UpdateGremioRolePayload): Promise<GremioRoleDTO> {
    const gremio = await this.resolvePrimaryOrThrow();
    await this.assertPermission(gremio.id, 'membros');

    await this.moderationService.validate(payload.nome);

    const updated = await this.repo.updateRole(roleId, gremio.id, {
      nome: payload.nome,
      ordem: payload.ordem ?? 0,
      pode_publicar_avisos: payload.podePublicarAvisos,
      pode_criar_enquetes: payload.podeCriarEnquetes,
      pode_editar_perfil: payload.podeEditarPerfil,
      pode_gerenciar_membros: payload.podeGerenciarMembros,
    });

    if (!updated) {
      throw new AppError('NOT_FOUND', 404, 'Cargo não encontrado.');
    }

    return mapRoleToDTO(updated);
  }

  async deleteRole(roleId: string): Promise<void> {
    const gremio = await this.resolvePrimaryOrThrow();
    await this.assertPermission(gremio.id, 'membros');

    const membersUsingRole = await this.repo.countMembersByRole(roleId);
    if (membersUsingRole > 0) {
      throw new AppError(
        'CONFLICT',
        409,
        'Não é possível excluir um cargo que possui membros vinculados.'
      );
    }

    const deleted = await this.repo.deleteRole(roleId, gremio.id);
    if (!deleted) {
      throw new AppError('NOT_FOUND', 404, 'Cargo não encontrado.');
    }
  }

  async addMember(payload: AddGremioMemberPayload): Promise<GremioMemberDTO> {
    const gremio = await this.resolvePrimaryOrThrow();
    await this.assertPermission(gremio.id, 'membros');

    const role = await this.repo.findRoleById(payload.cargoId);
    if (!role || role.gremio_id !== gremio.id) {
      throw new AppError('VALIDATION_ERROR', 400, 'Cargo inválido para este Grêmio.');
    }

    try {
      const added = await this.repo.addMember({
        gremio_id: gremio.id,
        usuario_id: payload.usuarioId,
        cargo_id: payload.cargoId,
      });
      return mapMemberToDTO(added);
    } catch (error) {
      const pgCode =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      if (pgCode === '23505') {
        throw new AppError('CONFLICT', 409, 'Este estudante já faz parte do Grêmio.');
      }
      throw error;
    }
  }

  async updateMember(memberId: string, payload: UpdateGremioMemberPayload): Promise<GremioMemberDTO> {
    const gremio = await this.resolvePrimaryOrThrow();
    await this.assertPermission(gremio.id, 'membros');

    const role = await this.repo.findRoleById(payload.cargoId);
    if (!role || role.gremio_id !== gremio.id) {
      throw new AppError('VALIDATION_ERROR', 400, 'Cargo inválido para este Grêmio.');
    }

    const updated = await this.repo.updateMemberRole(memberId, gremio.id, payload.cargoId);
    if (!updated) {
      throw new AppError('NOT_FOUND', 404, 'Membro não encontrado.');
    }

    return mapMemberToDTO(updated);
  }

  async removeMember(memberId: string): Promise<void> {
    const gremio = await this.resolvePrimaryOrThrow();
    await this.assertPermission(gremio.id, 'membros');

    const removed = await this.repo.removeMember(memberId, gremio.id);
    if (!removed) {
      throw new AppError('NOT_FOUND', 404, 'Membro não encontrado.');
    }
  }

  async searchUsers(term: string): Promise<GremioUserSearchItemDTO[]> {
    const rows = await this.repo.searchUsers(term);
    return rows.map((row) => ({
      id: row.id,
      nome: row.nome,
      turmaNome: row.turma_nome,
    }));
  }

  async createGremioNotice(payload: CreateGremioNoticeInput): Promise<RawNoticeWithAttachments> {
    if (!this.noticeRepo) {
      throw new AppError('INTERNAL_SERVER_ERROR', 500, 'Repositório de avisos não disponível.');
    }

    const gremio = await this.resolvePrimaryOrThrow();
    await this.assertPermission(gremio.id, 'avisos');

    const textsToModerate = [
      payload.titulo,
      payload.mensagem,
      ...(payload.links || []).map((l) => `${l.titulo} ${l.url}`),
    ]
      .filter(Boolean)
      .join(' ');

    await this.moderationService.validate(textsToModerate);

    return this.noticeRepo.create({
      titulo: payload.titulo,
      mensagem: payload.mensagem,
      remetente: 'Grêmio Estudantil',
      badge_destaque: payload.badgeDestaque,
      gremio_id: gremio.id,
      links: (payload.links || []) as unknown as NonNullable<Json>,
    });
  }

  async deleteGremioNotice(noticeId: string): Promise<void> {
    if (!this.noticeRepo) {
      throw new AppError('INTERNAL_SERVER_ERROR', 500, 'Repositório de avisos não disponível.');
    }

    const gremio = await this.resolvePrimaryOrThrow();
    await this.assertPermission(gremio.id, 'avisos');

    const existing = await this.noticeRepo.findById(noticeId);
    if (!existing || existing.gremio_id !== gremio.id) {
      throw new AppError('NOT_FOUND', 404, 'Aviso do Grêmio não encontrado.');
    }

    const storagePaths: string[] = [];
    if (existing.imagem_storage_path) {
      storagePaths.push(existing.imagem_storage_path);
    }
    if (Array.isArray(existing.avisos_gerais_anexos)) {
      for (const anexo of existing.avisos_gerais_anexos) {
        if (anexo.storage_path) {
          storagePaths.push(anexo.storage_path);
        }
      }
    }

    if (storagePaths.length > 0) {
      try {
        await this.noticeRepo.removeStorageFiles(storagePaths);
      } catch {
        // Prossegue na exclusão lógica mesmo se storage já estiver limpo
      }
    }

    await this.noticeRepo.delete(noticeId);
  }
}
