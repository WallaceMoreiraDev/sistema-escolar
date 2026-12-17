export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.17"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      avisos_gerais: {
        Row: {
          badge_destaque: Database["public"]["Enums"]["aviso_badge"]
          data_postagem: string | null
          gremio_id: string | null
          id: string
          imagem_storage_path: string | null
          imagem_url: string | null
          links: NonNullable<Json>
          mensagem: string
          remetente: Database["public"]["Enums"]["aviso_remetente"]
          titulo: string
        }
        ComputedFields: never
        Insert: {
          badge_destaque: Database["public"]["Enums"]["aviso_badge"]
          data_postagem?: string | null
          gremio_id?: string | null
          id?: string
          imagem_storage_path?: string | null
          imagem_url?: string | null
          links?: NonNullable<Json>
          mensagem: string
          remetente: Database["public"]["Enums"]["aviso_remetente"]
          titulo: string
        }
        Update: {
          badge_destaque?: Database["public"]["Enums"]["aviso_badge"]
          data_postagem?: string | null
          gremio_id?: string | null
          id?: string
          imagem_storage_path?: string | null
          imagem_url?: string | null
          links?: NonNullable<Json>
          mensagem?: string
          remetente?: Database["public"]["Enums"]["aviso_remetente"]
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "avisos_gerais_gremio_id_fkey"
            columns: ["gremio_id"]
            isOneToOne: false
            referencedRelation: "gremios"
            referencedColumns: ["id"]
          },
        ]
      }
      avisos_gerais_anexos: {
        Row: {
          aviso_id: string
          created_at: string
          criado_por: string | null
          id: string
          mime_type: string
          nome_arquivo: string
          storage_path: string
          tamanho_bytes: number
        }
        ComputedFields: never
        Insert: {
          aviso_id: string
          created_at?: string
          criado_por?: string | null
          id?: string
          mime_type: string
          nome_arquivo: string
          storage_path: string
          tamanho_bytes: number
        }
        Update: {
          aviso_id?: string
          created_at?: string
          criado_por?: string | null
          id?: string
          mime_type?: string
          nome_arquivo?: string
          storage_path?: string
          tamanho_bytes?: number
        }
        Relationships: [
          {
            foreignKeyName: "avisos_gerais_anexos_aviso_id_fkey"
            columns: ["aviso_id"]
            isOneToOne: false
            referencedRelation: "avisos_gerais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avisos_gerais_anexos_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      comunicados_plataforma: {
        Row: {
          ativo: boolean
          created_at: string
          criado_por: string | null
          cta_label: string | null
          cta_url: string | null
          dispensavel: boolean
          estilo: string
          expira_em: string | null
          id: string
          mensagem: string
          publico_alvo: string
          tipo: string
          titulo: string
          turma_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          criado_por?: string | null
          cta_label?: string | null
          cta_url?: string | null
          dispensavel?: boolean
          estilo?: string
          expira_em?: string | null
          id?: string
          mensagem: string
          publico_alvo?: string
          tipo: string
          titulo: string
          turma_id?: string | null
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          criado_por?: string | null
          cta_label?: string | null
          cta_url?: string | null
          dispensavel?: boolean
          estilo?: string
          expira_em?: string | null
          id?: string
          mensagem?: string
          publico_alvo?: string
          tipo?: string
          titulo?: string
          turma_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "comunicados_plataforma_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comunicados_plataforma_turma_id_fkey"
            columns: ["turma_id"]
            isOneToOne: false
            referencedRelation: "turmas"
            referencedColumns: ["id"]
          },
        ]
      }
      comunicados_plataforma_dispensas: {
        Row: {
          comunicado_id: string
          dispensado_em: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comunicado_id: string
          dispensado_em?: string
          user_id?: string
        }
        Update: {
          comunicado_id?: string
          dispensado_em?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comunicados_plataforma_dispensas_comunicado_id_fkey"
            columns: ["comunicado_id"]
            isOneToOne: false
            referencedRelation: "comunicados_plataforma"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comunicados_plataforma_dispensas_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      configuracao_global: {
        Row: {
          id: number
          meta_arrecadada_mes: number
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          id?: number
          meta_arrecadada_mes?: number
          updated_at?: string | null
        }
        Update: {
          id?: number
          meta_arrecadada_mes?: number
          updated_at?: string | null
        }
        Relationships: []
      }
      eventos: {
        Row: {
          anexo_url: string | null
          arquivado_em: string | null
          categoria: Database["public"]["Enums"]["evento_categoria"]
          created_at: string | null
          criado_por: string | null
          data_hora_limite: string
          data_referencia: string | null
          descricao: string | null
          grupo_destinatario: string
          id: string
          links: NonNullable<Json>
          materia: string
          turma_id: string
        }
        ComputedFields: never
        Insert: {
          anexo_url?: string | null
          arquivado_em?: string | null
          categoria: Database["public"]["Enums"]["evento_categoria"]
          created_at?: string | null
          criado_por?: string | null
          data_hora_limite: string
          data_referencia?: string | null
          descricao?: string | null
          grupo_destinatario?: string
          id?: string
          links?: NonNullable<Json>
          materia: string
          turma_id: string
        }
        Update: {
          anexo_url?: string | null
          arquivado_em?: string | null
          categoria?: Database["public"]["Enums"]["evento_categoria"]
          created_at?: string | null
          criado_por?: string | null
          data_hora_limite?: string
          data_referencia?: string | null
          descricao?: string | null
          grupo_destinatario?: string
          id?: string
          links?: NonNullable<Json>
          materia?: string
          turma_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "eventos_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eventos_turma_id_fkey"
            columns: ["turma_id"]
            isOneToOne: false
            referencedRelation: "turmas"
            referencedColumns: ["id"]
          },
        ]
      }
      eventos_anexos: {
        Row: {
          created_at: string
          criado_por: string | null
          evento_id: string
          id: string
          mime_type: string
          nome_arquivo: string
          storage_path: string
          tamanho_bytes: number
          turma_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          criado_por?: string | null
          evento_id: string
          id?: string
          mime_type: string
          nome_arquivo: string
          storage_path: string
          tamanho_bytes: number
          turma_id: string
        }
        Update: {
          created_at?: string
          criado_por?: string | null
          evento_id?: string
          id?: string
          mime_type?: string
          nome_arquivo?: string
          storage_path?: string
          tamanho_bytes?: number
          turma_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "eventos_anexos_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_eventos_anexos_evento_turma"
            columns: ["evento_id", "turma_id"]
            isOneToOne: false
            referencedRelation: "eventos"
            referencedColumns: ["id", "turma_id"]
          },
        ]
      }
      gremio_cargos: {
        Row: {
          created_at: string
          gremio_id: string
          id: string
          nome: string
          ordem: number
          pode_criar_enquetes: boolean
          pode_editar_perfil: boolean
          pode_gerenciar_membros: boolean
          pode_publicar_avisos: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          gremio_id: string
          id?: string
          nome: string
          ordem?: number
          pode_criar_enquetes?: boolean
          pode_editar_perfil?: boolean
          pode_gerenciar_membros?: boolean
          pode_publicar_avisos?: boolean
        }
        Update: {
          created_at?: string
          gremio_id?: string
          id?: string
          nome?: string
          ordem?: number
          pode_criar_enquetes?: boolean
          pode_editar_perfil?: boolean
          pode_gerenciar_membros?: boolean
          pode_publicar_avisos?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "gremio_cargos_gremio_id_fkey"
            columns: ["gremio_id"]
            isOneToOne: false
            referencedRelation: "gremios"
            referencedColumns: ["id"]
          },
        ]
      }
      gremio_membros: {
        Row: {
          cargo_id: string
          created_at: string
          gremio_id: string
          id: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          cargo_id: string
          created_at?: string
          gremio_id: string
          id?: string
          usuario_id: string
        }
        Update: {
          cargo_id?: string
          created_at?: string
          gremio_id?: string
          id?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gremio_membros_cargo_id_fkey"
            columns: ["cargo_id"]
            isOneToOne: false
            referencedRelation: "gremio_cargos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gremio_membros_gremio_id_fkey"
            columns: ["gremio_id"]
            isOneToOne: false
            referencedRelation: "gremios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gremio_membros_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      gremios: {
        Row: {
          ativo: boolean
          bio: string | null
          capa_storage_path: string | null
          capa_url: string | null
          created_at: string
          id: string
          lider_principal_id: string | null
          links: NonNullable<Json>
          logo_storage_path: string | null
          logo_url: string | null
          mostrar_diretoria: boolean
          mostrar_ouvidoria: boolean
          mostrar_pilares: boolean
          nome: string
          nome_chapa: string | null
          ouvidoria_descricao: string | null
          ouvidoria_titulo: string | null
          ouvidoria_url: string | null
          pilares: NonNullable<Json>
          tema_cor: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          bio?: string | null
          capa_storage_path?: string | null
          capa_url?: string | null
          created_at?: string
          id?: string
          lider_principal_id?: string | null
          links?: NonNullable<Json>
          logo_storage_path?: string | null
          logo_url?: string | null
          mostrar_diretoria?: boolean
          mostrar_ouvidoria?: boolean
          mostrar_pilares?: boolean
          nome?: string
          nome_chapa?: string | null
          ouvidoria_descricao?: string | null
          ouvidoria_titulo?: string | null
          ouvidoria_url?: string | null
          pilares?: NonNullable<Json>
          tema_cor?: string
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          bio?: string | null
          capa_storage_path?: string | null
          capa_url?: string | null
          created_at?: string
          id?: string
          lider_principal_id?: string | null
          links?: NonNullable<Json>
          logo_storage_path?: string | null
          logo_url?: string | null
          mostrar_diretoria?: boolean
          mostrar_ouvidoria?: boolean
          mostrar_pilares?: boolean
          nome?: string
          nome_chapa?: string | null
          ouvidoria_descricao?: string | null
          ouvidoria_titulo?: string | null
          ouvidoria_url?: string | null
          pilares?: NonNullable<Json>
          tema_cor?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "gremios_lider_principal_id_fkey"
            columns: ["lider_principal_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      links_uteis: {
        Row: {
          created_at: string | null
          criado_por: string | null
          id: string
          titulo: string
          turma_id: string
          url_link: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          criado_por?: string | null
          id?: string
          titulo: string
          turma_id: string
          url_link: string
        }
        Update: {
          created_at?: string | null
          criado_por?: string | null
          id?: string
          titulo?: string
          turma_id?: string
          url_link?: string
        }
        Relationships: [
          {
            foreignKeyName: "links_uteis_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "links_uteis_turma_id_fkey"
            columns: ["turma_id"]
            isOneToOne: false
            referencedRelation: "turmas"
            referencedColumns: ["id"]
          },
        ]
      }
      logs_seguranca_sistema: {
        Row: {
          created_at: string
          id: string
          motivo: string
          recurso: string
          tipo: string
          turma_id: string | null
          turma_nome: string | null
          user_id: string | null
          usuario_nome: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          motivo?: string
          recurso?: string
          tipo: string
          turma_id?: string | null
          turma_nome?: string | null
          user_id?: string | null
          usuario_nome?: string
        }
        Update: {
          created_at?: string
          id?: string
          motivo?: string
          recurso?: string
          tipo?: string
          turma_id?: string | null
          turma_nome?: string | null
          user_id?: string | null
          usuario_nome?: string
        }
        Relationships: [
          {
            foreignKeyName: "logs_seguranca_sistema_turma_id_fkey"
            columns: ["turma_id"]
            isOneToOne: false
            referencedRelation: "turmas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "logs_seguranca_sistema_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      notificacao_lembretes_enviados: {
        Row: {
          enviado_em: string
          evento_id: string
          id: string
          tipo_lembrete: string
          total_destinatarios: number
        }
        ComputedFields: never
        Insert: {
          enviado_em?: string
          evento_id: string
          id?: string
          tipo_lembrete: string
          total_destinatarios?: number
        }
        Update: {
          enviado_em?: string
          evento_id?: string
          id?: string
          tipo_lembrete?: string
          total_destinatarios?: number
        }
        Relationships: [
          {
            foreignKeyName: "notificacao_lembretes_enviados_evento_id_fkey"
            columns: ["evento_id"]
            isOneToOne: false
            referencedRelation: "eventos"
            referencedColumns: ["id"]
          },
        ]
      }
      notificacao_preferencias: {
        Row: {
          avisos_gerais: boolean
          lembretes_vespera: boolean
          novas_atividades: boolean
          oportunidades: boolean
          updated_at: string
          user_id: string
          votacoes: boolean
        }
        ComputedFields: never
        Insert: {
          avisos_gerais?: boolean
          lembretes_vespera?: boolean
          novas_atividades?: boolean
          oportunidades?: boolean
          updated_at?: string
          user_id?: string
          votacoes?: boolean
        }
        Update: {
          avisos_gerais?: boolean
          lembretes_vespera?: boolean
          novas_atividades?: boolean
          oportunidades?: boolean
          updated_at?: string
          user_id?: string
          votacoes?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "notificacao_preferencias_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      notificacoes_usuario: {
        Row: {
          created_at: string
          id: string
          lida_em: string | null
          mensagem: string
          tipo: string
          titulo: string
          url_destino: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          lida_em?: string | null
          mensagem: string
          tipo: string
          titulo: string
          url_destino?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          lida_em?: string | null
          mensagem?: string
          tipo?: string
          titulo?: string
          url_destino?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notificacoes_usuario_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      pedidos_turma: {
        Row: {
          ano: Database["public"]["Enums"]["ano_type"]
          created_at: string
          curso: string
          id: string
          justificativa: string | null
          local_sala: string | null
          status: Database["public"]["Enums"]["pedido_status"] | null
          turno: Database["public"]["Enums"]["turno_type"]
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          ano: Database["public"]["Enums"]["ano_type"]
          created_at?: string
          curso: string
          id?: string
          justificativa?: string | null
          local_sala?: string | null
          status?: Database["public"]["Enums"]["pedido_status"] | null
          turno: Database["public"]["Enums"]["turno_type"]
          usuario_id: string
        }
        Update: {
          ano?: Database["public"]["Enums"]["ano_type"]
          created_at?: string
          curso?: string
          id?: string
          justificativa?: string | null
          local_sala?: string | null
          status?: Database["public"]["Enums"]["pedido_status"] | null
          turno?: Database["public"]["Enums"]["turno_type"]
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pedidos_turma_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          is_pwa_standalone: boolean
          last_used_at: string | null
          p256dh: string
          plataforma: string
          updated_at: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          is_pwa_standalone?: boolean
          last_used_at?: string | null
          p256dh: string
          plataforma?: string
          updated_at?: string
          user_agent?: string | null
          user_id?: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          is_pwa_standalone?: boolean
          last_used_at?: string | null
          p256dh?: string
          plataforma?: string
          updated_at?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      storage_deletion_queue: {
        Row: {
          bucket_name: string
          created_at: string
          id: string
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          bucket_name?: string
          created_at?: string
          id?: string
          storage_path: string
        }
        Update: {
          bucket_name?: string
          created_at?: string
          id?: string
          storage_path?: string
        }
        Relationships: []
      }
      turma_ciclo_auditoria: {
        Row: {
          acao: string
          ator_id: string | null
          created_at: string
          id: string
          resumo: NonNullable<Json>
          turma_id: string
        }
        ComputedFields: never
        Insert: {
          acao: string
          ator_id?: string | null
          created_at?: string
          id?: string
          resumo?: NonNullable<Json>
          turma_id: string
        }
        Update: {
          acao?: string
          ator_id?: string | null
          created_at?: string
          id?: string
          resumo?: NonNullable<Json>
          turma_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "turma_ciclo_auditoria_ator_id_fkey"
            columns: ["ator_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "turma_ciclo_auditoria_turma_id_fkey"
            columns: ["turma_id"]
            isOneToOne: false
            referencedRelation: "turmas"
            referencedColumns: ["id"]
          },
        ]
      }
      turma_reportes_ciclo: {
        Row: {
          autor_id: string
          created_at: string
          detalhes: string | null
          id: string
          motivo: string
          resolvido_em: string | null
          resolvido_por: string | null
          resposta_admin: string | null
          status: string
          turma_id: string
        }
        ComputedFields: never
        Insert: {
          autor_id: string
          created_at?: string
          detalhes?: string | null
          id?: string
          motivo: string
          resolvido_em?: string | null
          resolvido_por?: string | null
          resposta_admin?: string | null
          status?: string
          turma_id: string
        }
        Update: {
          autor_id?: string
          created_at?: string
          detalhes?: string | null
          id?: string
          motivo?: string
          resolvido_em?: string | null
          resolvido_por?: string | null
          resposta_admin?: string | null
          status?: string
          turma_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "turma_reportes_ciclo_autor_id_fkey"
            columns: ["autor_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "turma_reportes_ciclo_resolvido_por_fkey"
            columns: ["resolvido_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "turma_reportes_ciclo_turma_id_fkey"
            columns: ["turma_id"]
            isOneToOne: false
            referencedRelation: "turmas"
            referencedColumns: ["id"]
          },
        ]
      }
      turmas: {
        Row: {
          ano: Database["public"]["Enums"]["ano_type"]
          ciclo_letivo: string
          codigo_convite: string
          curso: string
          data_criacao: string | null
          id: string
          lideranca_provisoria: boolean
          local_sala: string | null
          nome_oficial: string
          status_ciclo: string
          subgrupo_ciclo_versao: number
          turno: Database["public"]["Enums"]["turno_type"]
          virada_em: string | null
        }
        ComputedFields: never
        Insert: {
          ano: Database["public"]["Enums"]["ano_type"]
          ciclo_letivo?: string
          codigo_convite: string
          curso: string
          data_criacao?: string | null
          id?: string
          lideranca_provisoria?: boolean
          local_sala?: string | null
          nome_oficial: string
          status_ciclo?: string
          subgrupo_ciclo_versao?: number
          turno: Database["public"]["Enums"]["turno_type"]
          virada_em?: string | null
        }
        Update: {
          ano?: Database["public"]["Enums"]["ano_type"]
          ciclo_letivo?: string
          codigo_convite?: string
          curso?: string
          data_criacao?: string | null
          id?: string
          lideranca_provisoria?: boolean
          local_sala?: string | null
          nome_oficial?: string
          status_ciclo?: string
          subgrupo_ciclo_versao?: number
          turno?: Database["public"]["Enums"]["turno_type"]
          virada_em?: string | null
        }
        Relationships: []
      }
      usuario_tarefas_concluidas: {
        Row: {
          concluido_em: string
          evento_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          concluido_em?: string
          evento_id: string
          user_id: string
        }
        Update: {
          concluido_em?: string
          evento_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "usuario_tarefas_concluidas_evento_id_fkey"
            columns: ["evento_id"]
            isOneToOne: false
            referencedRelation: "eventos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "usuario_tarefas_concluidas_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      usuarios: {
        Row: {
          data_entrada_turma: string | null
          email: string
          id: string
          nome: string
          onboarding_concluido: boolean
          role: Database["public"]["Enums"]["user_role"] | null
          subgrupo_confirmado_versao: number
          subgrupo_turma: string
          termos_aceitos_em: string | null
          turma_id: string | null
        }
        ComputedFields: never
        Insert: {
          data_entrada_turma?: string | null
          email: string
          id: string
          nome: string
          onboarding_concluido?: boolean
          role?: Database["public"]["Enums"]["user_role"] | null
          subgrupo_confirmado_versao?: number
          subgrupo_turma?: string
          termos_aceitos_em?: string | null
          turma_id?: string | null
        }
        Update: {
          data_entrada_turma?: string | null
          email?: string
          id?: string
          nome?: string
          onboarding_concluido?: boolean
          role?: Database["public"]["Enums"]["user_role"] | null
          subgrupo_confirmado_versao?: number
          subgrupo_turma?: string
          termos_aceitos_em?: string | null
          turma_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "usuarios_turma_id_fkey"
            columns: ["turma_id"]
            isOneToOne: false
            referencedRelation: "turmas"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      aprovar_pedido_turma: {
        Args: {
          p_codigo_convite: string
          p_nome_oficial: string
          p_pedido_id: string
        }
        Returns: string
      }
      atualizar_status_ciclo_turma: {
        Args: { p_status_ciclo: string; p_turma_id: string }
        Returns: Json
      }
      buscar_subscriptions_aviso_geral: {
        Args: { p_autor_id?: string }
        Returns: {
          auth: string
          endpoint: string
          p256dh: string
          subscription_id: string
          user_id: string
        }[]
      }
      buscar_subscriptions_evento: {
        Args: {
          p_autor_id?: string
          p_evento_id?: string
          p_grupo_destinatario: string
          p_tipo: string
          p_turma_id: string
        }
        Returns: {
          auth: string
          endpoint: string
          p256dh: string
          subscription_id: string
          user_id: string
        }[]
      }
      buscar_usuarios_para_gremio: {
        Args: { p_termo: string }
        Returns: {
          id: string
          nome: string
          turma_nome: string
        }[]
      }
      criar_notificacoes_inbox_evento: {
        Args: {
          p_autor_id?: string
          p_evento_id?: string
          p_grupo_destinatario: string
          p_mensagem: string
          p_tipo: string
          p_titulo: string
          p_turma_id: string
          p_url_destino: string
        }
        Returns: number
      }
      criar_notificacoes_inbox_mural: {
        Args: {
          p_autor_id?: string
          p_mensagem: string
          p_titulo: string
          p_url_destino: string
        }
        Returns: number
      }
      entrar_turma_por_codigo: {
        Args: { p_codigo_convite: string }
        Returns: Json
      }
      excluir_turma: { Args: { p_turma_id: string }; Returns: undefined }
      executar_virada_ciclo_turma: {
        Args: {
          p_ano?: Database["public"]["Enums"]["ano_type"]
          p_ciclo_letivo: string
          p_curso?: string
          p_data_corte_arquivamento?: string
          p_gerar_novo_codigo?: boolean
          p_lider_anterior_id?: string
          p_local_sala?: string
          p_modo_lideranca?: string
          p_nome_oficial: string
          p_novo_lider_id?: string
          p_pedir_reconfirmacao_subgrupo?: boolean
          p_remover_link_ids?: string[]
          p_turma_id: string
          p_turno: Database["public"]["Enums"]["turno_type"]
        }
        Returns: Json
      }
      expulsar_membro_turma: {
        Args: { p_membro_id: string }
        Returns: undefined
      }
      expurgar_anexos_antigos_eventos: {
        Args: Record<PropertyKey, never>
        Returns: {
          storage_path: string
        }[]
      }
      expurgar_anexos_sistema: {
        Args: Record<PropertyKey, never>
        Returns: {
          bucket_name: string
          storage_path: string
        }[]
      }
      expurgar_notificacoes_antigas: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      get_my_turma_id: { Args: Record<PropertyKey, never>; Returns: string }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_lider: { Args: Record<PropertyKey, never>; Returns: boolean }
      obter_crescimento_admin: {
        Args: { p_end_date: string; p_start_date: string; p_turma_id?: string }
        Returns: Json
      }
      obter_estatisticas_admin: { Args: { p_turma_id?: string }; Returns: Json }
      obter_resumo_storage_sistema: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      promover_membro_lider: {
        Args: { p_membro_id: string }
        Returns: undefined
      }
      rebaixar_lider_membro: {
        Args: { p_membro_id: string }
        Returns: undefined
      }
      reconfirmar_subgrupo_ciclo: {
        Args: { p_subgrupo: string }
        Returns: Json
      }
      registrar_incidente_seguranca: {
        Args: {
          p_motivo?: string
          p_recurso?: string
          p_tipo: string
          p_turma_id?: string
          p_user_id: string
        }
        Returns: undefined
      }
      resolver_reporte_ciclo: {
        Args: { p_reporte_id: string; p_resposta_admin?: string }
        Returns: Json
      }
      restaurar_eventos_arquivados: {
        Args: {
          p_arquivado_em?: string
          p_evento_ids?: string[]
          p_turma_id: string
        }
        Returns: Json
      }
      sair_da_turma: { Args: Record<PropertyKey, never>; Returns: undefined }
      upsert_push_subscription: {
        Args: {
          p_auth: string
          p_endpoint: string
          p_is_pwa_standalone?: boolean
          p_p256dh: string
          p_plataforma?: string
          p_user_agent?: string
        }
        Returns: string
      }
      usuario_tem_permissao_gremio: {
        Args: { p_gremio_id: string; p_permissao: string }
        Returns: boolean
      }
    }
    Enums: {
      ano_type: "1º" | "2º" | "3º"
      aviso_badge: "Urgente" | "Informativo" | "Evento"
      aviso_remetente:
        | "Diretoria ETEC"
        | "Coordenação"
        | "Administração da Plataforma"
        | "Grêmio Estudantil"
      evento_categoria: "Prova" | "Trabalho" | "Tarefa" | "Aviso"
      pedido_status: "pendente" | "aprovado" | "rejeitado"
      turno_type: "Manhã" | "Tarde" | "Noite" | "Integral"
      user_role: "ALUNO" | "LIDER" | "ADMIN"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      ano_type: ["1º", "2º", "3º"],
      aviso_badge: ["Urgente", "Informativo", "Evento"],
      aviso_remetente: [
        "Diretoria ETEC",
        "Coordenação",
        "Administração da Plataforma",
        "Grêmio Estudantil",
      ],
      evento_categoria: ["Prova", "Trabalho", "Tarefa", "Aviso"],
      pedido_status: ["pendente", "aprovado", "rejeitado"],
      turno_type: ["Manhã", "Tarde", "Noite", "Integral"],
      user_role: ["ALUNO", "LIDER", "ADMIN"],
    },
  },
} as const
