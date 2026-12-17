import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Loader2, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { GremioProfileDTO, GremioRoleDTO } from '@shared/types';
import { CreateGremioRoleInput, createGremioRoleSchema } from '@shared/schemas/gremioSchema';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { useCreateGremioRole, useDeleteGremioRole } from '../../hooks/useGremio';
import { resolveGremioFriendlyError } from '../../utils/gremioErrors';

interface GremioRolesTabProps {
  gremio: GremioProfileDTO;
}

/**
 * Sub-aba Cargos do Painel do Grêmio:
 * criação de cargos livres com permissões granulares e exclusão protegida por ConfirmModal.
 */
export function GremioRolesTab({ gremio }: GremioRolesTabProps) {
  const createRoleMutation = useCreateGremioRole();
  const deleteRoleMutation = useDeleteGremioRole();
  const [roleToDelete, setRoleToDelete] = useState<GremioRoleDTO | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const roleForm = useForm<CreateGremioRoleInput>({
    resolver: zodResolver(createGremioRoleSchema),
    defaultValues: {
      nome: '',
      ordem: gremio.cargos.length,
      podePublicarAvisos: false,
      podeCriarEnquetes: false,
      podeEditarPerfil: false,
      podeGerenciarMembros: false,
    },
  });

  const handleCreateRole = roleForm.handleSubmit(async (values) => {
    setFormError(null);
    try {
      await createRoleMutation.mutateAsync(values);
      roleForm.reset({
        nome: '',
        ordem: gremio.cargos.length + 1,
        podePublicarAvisos: false,
        podeCriarEnquetes: false,
        podeEditarPerfil: false,
        podeGerenciarMembros: false,
      });
      toast.success('Cargo criado com sucesso.');
    } catch (err) {
      const msg = resolveGremioFriendlyError(err, 'Erro ao criar cargo.');
      setFormError(msg);
      toast.error(msg);
    }
  });

  const handleConfirmDeleteRole = async () => {
    if (!roleToDelete) return;
    try {
      await deleteRoleMutation.mutateAsync(roleToDelete.id);
      toast.success(`Cargo "${roleToDelete.nome}" removido.`);
      setRoleToDelete(null);
    } catch (err) {
      const msg = resolveGremioFriendlyError(err, 'Não foi possível excluir o cargo.');
      toast.error(msg);
      setRoleToDelete(null);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleCreateRole}
        className="p-4 rounded-2xl border border-border/80 bg-card/60 space-y-4"
      >
        <h3 className="text-sm font-bold text-foreground">Criar Novo Cargo</h3>
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_110px] gap-3">
          <div>
            <input
              {...roleForm.register('nome')}
              placeholder="Ex: Vice-Presidente, Comunicação, Esportes..."
              className="w-full px-3.5 py-2 rounded-xl bg-background/80 border border-border text-xs text-foreground"
            />
            {roleForm.formState.errors.nome && (
              <p className="text-[11px] text-destructive mt-1">
                {roleForm.formState.errors.nome.message}
              </p>
            )}
          </div>
          <input
            type="number"
            {...roleForm.register('ordem')}
            min={0}
            max={999}
            placeholder="Ordem"
            className="w-full px-3.5 py-2 rounded-xl bg-background/80 border border-border text-xs text-foreground"
            title="Ordem de exibição na diretoria"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          <label className="flex items-center gap-2 p-2.5 rounded-xl border border-border/70 cursor-pointer hover:bg-muted/40 transition-colors">
            <input
              type="checkbox"
              {...roleForm.register('podePublicarAvisos')}
              className="rounded accent-primary"
            />
            <span className="font-medium text-foreground">
              Publicar e excluir avisos do Grêmio
            </span>
          </label>
          <label className="flex items-center gap-2 p-2.5 rounded-xl border border-border/70 cursor-pointer hover:bg-muted/40 transition-colors">
            <input
              type="checkbox"
              {...roleForm.register('podeCriarEnquetes')}
              className="rounded accent-primary"
            />
            <span className="font-medium text-foreground">Criar e encerrar enquetes</span>
          </label>
          <label className="flex items-center gap-2 p-2.5 rounded-xl border border-border/70 cursor-pointer hover:bg-muted/40 transition-colors">
            <input
              type="checkbox"
              {...roleForm.register('podeEditarPerfil')}
              className="rounded accent-primary"
            />
            <span className="font-medium text-foreground">
              Editar identidade, paleta e blocos
            </span>
          </label>
          <label className="flex items-center gap-2 p-2.5 rounded-xl border border-border/70 cursor-pointer hover:bg-muted/40 transition-colors">
            <input
              type="checkbox"
              {...roleForm.register('podeGerenciarMembros')}
              className="rounded accent-primary"
            />
            <span className="font-medium text-foreground">Gerenciar cargos e membros</span>
          </label>
        </div>

        {formError && (
          <div
            role="alert"
            className="flex items-center gap-2 text-xs font-semibold text-destructive bg-destructive/10 border border-destructive/20 px-3 py-2 rounded-xl"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={createRoleMutation.isPending}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold shadow-sm shadow-primary/20 cursor-pointer disabled:opacity-50 transition-all active:scale-95"
          >
            {createRoleMutation.isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Plus className="w-3.5 h-3.5" />
            )}
            <span>{createRoleMutation.isPending ? 'Criando...' : 'Criar Cargo'}</span>
          </button>
        </div>
      </form>

      <div className="space-y-2.5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Cargos Configurados ({gremio.cargos.length})
        </h3>
        {gremio.cargos.length === 0 ? (
          <p className="text-xs text-muted-foreground py-4 text-center">
            Nenhum cargo criado ainda. Crie o primeiro cargo acima para vincular membros.
          </p>
        ) : (
          gremio.cargos.map((role: GremioRoleDTO) => (
            <div
              key={role.id}
              className="p-3.5 rounded-2xl border border-border/70 bg-card/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <p className="text-sm font-bold text-foreground">{role.nome}</p>
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {role.podePublicarAvisos && (
                    <span className="px-2 py-0.5 rounded-md bg-primary/10 text-primary text-[10px] font-bold">
                      Avisos
                    </span>
                  )}
                  {role.podeCriarEnquetes && (
                    <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold">
                      Enquetes
                    </span>
                  )}
                  {role.podeEditarPerfil && (
                    <span className="px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-600 dark:text-sky-400 text-[10px] font-bold">
                      Perfil
                    </span>
                  )}
                  {role.podeGerenciarMembros && (
                    <span className="px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[10px] font-bold">
                      Membros
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setRoleToDelete(role)}
                className="p-2 rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors self-end sm:self-center cursor-pointer"
                aria-label={`Excluir cargo ${role.nome}`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))
        )}
      </div>

      <ConfirmModal
        isOpen={Boolean(roleToDelete)}
        title="Excluir Cargo"
        message={`Tem certeza que deseja excluir o cargo "${roleToDelete?.nome ?? ''}"?`}
        confirmText="Excluir Cargo"
        cancelText="Cancelar"
        isDestructive
        isLoading={deleteRoleMutation.isPending}
        onConfirm={() => void handleConfirmDeleteRole()}
        onCancel={() => setRoleToDelete(null)}
      />
    </div>
  );
}
