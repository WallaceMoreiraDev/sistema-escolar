import { SupabaseClient } from '@supabase/supabase-js';
import { Database } from '@shared/types/database.types';

export type RawGremioRow = Database['public']['Tables']['gremios']['Row'];
export type RawGremioRoleRow = Database['public']['Tables']['gremio_cargos']['Row'];
export type RawGremioMemberRow = Database['public']['Tables']['gremio_membros']['Row'];

export interface RawGremioMemberWithRelations extends RawGremioMemberRow {
  usuario: {
    id: string;
    nome: string;
    turma: { nome_oficial: string } | null;
  } | null;
  cargo: {
    id: string;
    nome: string;
    ordem: number;
  } | null;
}

export interface RawGremioFull extends RawGremioRow {
  lider: { id: string; nome: string } | null;
}

export class GremioRepository {
  public static readonly BUCKET_NAME = 'mural-anexos';

  constructor(private readonly supabase: SupabaseClient<Database>) {}

  /**
   * Busca o registro principal do Grêmio (single-tenant atual, pronto para multi-escola).
   */
  async findPrimaryGremio(): Promise<RawGremioFull | null> {
    const { data, error } = await this.supabase
      .from('gremios')
      .select(
        `
        id,
        nome,
        nome_chapa,
        bio,
        ativo,
        logo_url,
        logo_storage_path,
        capa_url,
        capa_storage_path,
        tema_cor,
        links,
        mostrar_pilares,
        pilares,
        mostrar_diretoria,
        mostrar_ouvidoria,
        ouvidoria_titulo,
        ouvidoria_descricao,
        ouvidoria_url,
        lider_principal_id,
        created_at,
        updated_at,
        lider:usuarios!gremios_lider_principal_id_fkey (
          id,
          nome
        )
      `
      )
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (error) {
      throw error;
    }

    return (data as unknown as RawGremioFull) ?? null;
  }

  async listRoles(gremioId: string): Promise<RawGremioRoleRow[]> {
    const { data, error } = await this.supabase
      .from('gremio_cargos')
      .select('*')
      .eq('gremio_id', gremioId)
      .order('ordem', { ascending: true })
      .order('created_at', { ascending: true });

    if (error) {
      throw error;
    }

    return data || [];
  }

  async listMembers(gremioId: string): Promise<RawGremioMemberWithRelations[]> {
    const { data, error } = await this.supabase
      .from('gremio_membros')
      .select(
        `
        id,
        gremio_id,
        usuario_id,
        cargo_id,
        created_at,
        usuario:usuarios!gremio_membros_usuario_id_fkey (
          id,
          nome,
          turma:turmas!usuarios_turma_id_fkey (
            nome_oficial
          )
        ),
        cargo:gremio_cargos!gremio_membros_cargo_id_fkey (
          id,
          nome,
          ordem
        )
      `
      )
      .eq('gremio_id', gremioId)
      .order('created_at', { ascending: true });

    if (error) {
      throw error;
    }

    return (data as unknown as RawGremioMemberWithRelations[]) || [];
  }

  async checkUserPermission(gremioId: string, permissao: string): Promise<boolean> {
    const { data, error } = await this.supabase.rpc('usuario_tem_permissao_gremio', {
      p_gremio_id: gremioId,
      p_permissao: permissao,
    });

    if (error) {
      throw error;
    }

    return Boolean(data);
  }

  async updateGremio(
    gremioId: string,
    payload: Database['public']['Tables']['gremios']['Update']
  ): Promise<RawGremioFull> {
    const { data, error } = await this.supabase
      .from('gremios')
      .update({
        ...payload,
        updated_at: new Date().toISOString(),
      })
      .eq('id', gremioId)
      .select(
        `
        id,
        nome,
        nome_chapa,
        bio,
        ativo,
        logo_url,
        logo_storage_path,
        capa_url,
        capa_storage_path,
        tema_cor,
        links,
        mostrar_pilares,
        pilares,
        mostrar_diretoria,
        mostrar_ouvidoria,
        ouvidoria_titulo,
        ouvidoria_descricao,
        ouvidoria_url,
        lider_principal_id,
        created_at,
        updated_at,
        lider:usuarios!gremios_lider_principal_id_fkey (
          id,
          nome
        )
      `
      )
      .single();

    if (error || !data) {
      throw error || new Error('Falha ao atualizar dados do Grêmio.');
    }

    return data as unknown as RawGremioFull;
  }

  async createSignedLogoUrl(storagePath: string, expiresIn = 86400): Promise<string | null> {
    try {
      const { data, error } = await this.supabase.storage
        .from(GremioRepository.BUCKET_NAME)
        .createSignedUrl(storagePath, expiresIn);

      if (error || !data?.signedUrl) {
        return null;
      }
      return data.signedUrl;
    } catch {
      return null;
    }
  }

  async uploadLogoFile(
    storagePath: string,
    fileData: ArrayBuffer | Uint8Array,
    contentType: string
  ): Promise<void> {
    const { error } = await this.supabase.storage
      .from(GremioRepository.BUCKET_NAME)
      .upload(storagePath, fileData, {
        contentType,
        upsert: false,
      });

    if (error) {
      throw error;
    }
  }

  async removeLogoFile(storagePath: string): Promise<void> {
    const { error } = await this.supabase.storage
      .from(GremioRepository.BUCKET_NAME)
      .remove([storagePath]);

    if (error) {
      throw error;
    }
  }

  async createRole(
    payload: Database['public']['Tables']['gremio_cargos']['Insert']
  ): Promise<RawGremioRoleRow> {
    const { data, error } = await this.supabase
      .from('gremio_cargos')
      .insert(payload)
      .select('*')
      .single();

    if (error || !data) {
      throw error || new Error('Falha ao criar cargo do Grêmio.');
    }

    return data;
  }

  async findRoleById(roleId: string): Promise<RawGremioRoleRow | null> {
    const { data, error } = await this.supabase
      .from('gremio_cargos')
      .select('*')
      .eq('id', roleId)
      .maybeSingle();

    if (error) {
      throw error;
    }

    return data ?? null;
  }

  async updateRole(
    roleId: string,
    gremioId: string,
    payload: Database['public']['Tables']['gremio_cargos']['Update']
  ): Promise<RawGremioRoleRow | null> {
    const { data, error } = await this.supabase
      .from('gremio_cargos')
      .update(payload)
      .eq('id', roleId)
      .eq('gremio_id', gremioId)
      .select('*')
      .maybeSingle();

    if (error) {
      throw error;
    }

    return data ?? null;
  }

  async countMembersByRole(roleId: string): Promise<number> {
    const { count, error } = await this.supabase
      .from('gremio_membros')
      .select('id', { count: 'exact', head: true })
      .eq('cargo_id', roleId);

    if (error) {
      throw error;
    }

    return count || 0;
  }

  async deleteRole(roleId: string, gremioId: string): Promise<boolean> {
    const { data, error } = await this.supabase
      .from('gremio_cargos')
      .delete()
      .eq('id', roleId)
      .eq('gremio_id', gremioId)
      .select('id')
      .maybeSingle();

    if (error) {
      throw error;
    }

    return Boolean(data);
  }

  async addMember(
    payload: Database['public']['Tables']['gremio_membros']['Insert']
  ): Promise<RawGremioMemberWithRelations> {
    const { data, error } = await this.supabase
      .from('gremio_membros')
      .insert(payload)
      .select(
        `
        id,
        gremio_id,
        usuario_id,
        cargo_id,
        created_at,
        usuario:usuarios!gremio_membros_usuario_id_fkey (
          id,
          nome,
          turma:turmas!usuarios_turma_id_fkey (
            nome_oficial
          )
        ),
        cargo:gremio_cargos!gremio_membros_cargo_id_fkey (
          id,
          nome,
          ordem
        )
      `
      )
      .single();

    if (error || !data) {
      throw error || new Error('Falha ao adicionar membro ao Grêmio.');
    }

    return data as unknown as RawGremioMemberWithRelations;
  }

  async updateMemberRole(
    memberId: string,
    gremioId: string,
    cargoId: string
  ): Promise<RawGremioMemberWithRelations | null> {
    const { data, error } = await this.supabase
      .from('gremio_membros')
      .update({ cargo_id: cargoId })
      .eq('id', memberId)
      .eq('gremio_id', gremioId)
      .select(
        `
        id,
        gremio_id,
        usuario_id,
        cargo_id,
        created_at,
        usuario:usuarios!gremio_membros_usuario_id_fkey (
          id,
          nome,
          turma:turmas!usuarios_turma_id_fkey (
            nome_oficial
          )
        ),
        cargo:gremio_cargos!gremio_membros_cargo_id_fkey (
          id,
          nome,
          ordem
        )
      `
      )
      .maybeSingle();

    if (error) {
      throw error;
    }

    return (data as unknown as RawGremioMemberWithRelations) ?? null;
  }

  async removeMember(memberId: string, gremioId: string): Promise<boolean> {
    const { data, error } = await this.supabase
      .from('gremio_membros')
      .delete()
      .eq('id', memberId)
      .eq('gremio_id', gremioId)
      .select('id')
      .maybeSingle();

    if (error) {
      throw error;
    }

    return Boolean(data);
  }

  async searchUsers(term: string): Promise<Array<{ id: string; nome: string; turma_nome: string | null }>> {
    const { data, error } = await this.supabase.rpc('buscar_usuarios_para_gremio', {
      p_termo: term,
    });

    if (error) {
      throw error;
    }

    return data || [];
  }
}
