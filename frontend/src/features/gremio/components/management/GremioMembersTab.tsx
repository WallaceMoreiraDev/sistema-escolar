import { useState } from 'react';
import { AlertCircle, Loader2, Search, Trash2, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { GremioMemberDTO, GremioProfileDTO } from '@shared/types';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import {
  useAddGremioMember,
  useRemoveGremioMember,
  useSearchGremioUsers,
  useUpdateGremioMember,
} from '../../hooks/useGremio';
import { resolveGremioFriendlyError } from '../../utils/gremioErrors';

interface GremioMembersTabProps {
  gremio: GremioProfileDTO;
}

/**
 * Sub-aba Membros do Painel do Grêmio:
 * busca estudantes por nome, vincula a cargos livres, altera cargo e remove com ConfirmModal.
 */
export function GremioMembersTab({ gremio }: GremioMembersTabProps) {
  const [userSearchTerm, setUserSearchTerm] = useState('');
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [selectedRoleId, setSelectedRoleId] = useState<string>('');
  const [memberToRemove, setMemberToRemove] = useState<GremioMemberDTO | null>(null);
  const [updatingMemberId, setUpdatingMemberId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const { data: searchedUsers = [], isFetching: isSearchingUsers } = useSearchGremioUsers(
    userSearchTerm,
    true
  );
  const addMemberMutation = useAddGremioMember();
  const updateMemberMutation = useUpdateGremioMember();
  const removeMemberMutation = useRemoveGremioMember();

  const handleAddMember = async () => {
    if (!selectedUserId || !selectedRoleId) return;
    setActionError(null);
    try {
      await addMemberMutation.mutateAsync({
        usuarioId: selectedUserId,
        cargoId: selectedRoleId,
      });
      setSelectedUserId('');
      setUserSearchTerm('');
      toast.success('Membro adicionado à diretoria do Grêmio.');
    } catch (err) {
      const msg = resolveGremioFriendlyError(err, 'Erro ao adicionar membro.');
      setActionError(msg);
      toast.error(msg);
    }
  };

  const handleChangeMemberRole = async (memberId: string, cargoId: string) => {
    setActionError(null);
    setUpdatingMemberId(memberId);
    try {
      await updateMemberMutation.mutateAsync({ id: memberId, payload: { cargoId } });
      toast.success('Cargo do membro atualizado.');
    } catch (err) {
      const msg = resolveGremioFriendlyError(err, 'Erro ao alterar cargo do membro.');
      setActionError(msg);
      toast.error(msg);
    } finally {
      setUpdatingMemberId(null);
    }
  };

  const handleConfirmRemoveMember = async () => {
    if (!memberToRemove) return;
    setActionError(null);
    try {
      await removeMemberMutation.mutateAsync(memberToRemove.id);
      toast.success(`${memberToRemove.nome} removido da diretoria.`);
      setMemberToRemove(null);
    } catch (err) {
      const msg = resolveGremioFriendlyError(err, 'Erro ao remover membro.');
      setActionError(msg);
      toast.error(msg);
      setMemberToRemove(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="p-4 rounded-2xl border border-border/80 bg-card/60 space-y-3">
        <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-primary" />
          <span>Adicionar Membro à Diretoria</span>
        </h3>

        {gremio.cargos.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Crie ao menos um cargo na aba &quot;Cargos&quot; antes de adicionar membros.
          </p>
        ) : (
          <div className="space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={userSearchTerm}
                onChange={(e) => setUserSearchTerm(e.target.value)}
                placeholder="Buscar estudante pelo nome (mín. 2 letras)..."
                className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-background/80 border border-border text-xs text-foreground"
              />
            </div>

            {isSearchingUsers && (
              <div className="space-y-1.5 animate-pulse">
                <div className="h-8 rounded-xl bg-muted/60" />
                <div className="h-8 rounded-xl bg-muted/60" />
              </div>
            )}

            {searchedUsers.length > 0 && (
              <div className="max-h-40 overflow-y-auto rounded-xl border border-border/80 divide-y divide-border/50">
                {searchedUsers.map((u) => {
                  const isSelected = selectedUserId === u.id;
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => setSelectedUserId(u.id)}
                      className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-primary/10 text-primary font-bold'
                          : 'hover:bg-muted/60 text-foreground'
                      }`}
                    >
                      <span>{u.nome}</span>
                      <span className="text-[11px] text-muted-foreground">
                        {u.turmaNome || 'Sem turma'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2">
              <select
                value={selectedRoleId}
                onChange={(e) => setSelectedRoleId(e.target.value)}
                className="flex-1 px-3 py-2.5 rounded-xl bg-background/80 border border-border text-xs text-foreground"
              >
                <option value="">Selecione um cargo...</option>
                {gremio.cargos.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => void handleAddMember()}
                disabled={!selectedUserId || !selectedRoleId || addMemberMutation.isPending}
                className="px-4 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold shadow-sm shadow-primary/20 disabled:opacity-50 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-95"
              >
                {addMemberMutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{addMemberMutation.isPending ? 'Adicionando...' : 'Vincular Membro'}</span>
              </button>
            </div>
          </div>
        )}

        {actionError && (
          <div
            role="alert"
            className="flex items-center gap-2 text-xs font-semibold text-destructive bg-destructive/10 border border-destructive/20 px-3 py-2 rounded-xl"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}
      </div>

      <div className="space-y-2.5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Membros Atuais ({gremio.membros.length})
        </h3>
        {gremio.membros.length === 0 ? (
          <p className="text-xs text-muted-foreground py-4 text-center">
            Nenhum membro vinculado ainda além do líder principal.
          </p>
        ) : (
          gremio.membros.map((m) => (
            <div
              key={m.id}
              className="p-3.5 rounded-2xl border border-border/70 bg-card/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-bold text-foreground truncate">{m.nome}</p>
                <p className="text-xs text-muted-foreground truncate">
                  {m.turmaNome || 'Sem turma'}
                </p>
              </div>

              <div className="flex items-center gap-2">
                {updatingMemberId === m.id && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-primary shrink-0" />
                )}
                <select
                  value={m.cargoId}
                  disabled={updatingMemberId === m.id}
                  onChange={(e) => void handleChangeMemberRole(m.id, e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl bg-background/80 border border-border text-xs text-foreground disabled:opacity-50"
                >
                  {gremio.cargos.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => setMemberToRemove(m)}
                  className="p-2 rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                  aria-label={`Remover ${m.nome}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <ConfirmModal
        isOpen={Boolean(memberToRemove)}
        title="Remover Membro"
        message={`Tem certeza que deseja remover "${memberToRemove?.nome ?? ''}" da diretoria do Grêmio?`}
        confirmText="Remover"
        cancelText="Cancelar"
        isDestructive
        isLoading={removeMemberMutation.isPending}
        onConfirm={() => void handleConfirmRemoveMember()}
        onCancel={() => setMemberToRemove(null)}
      />
    </div>
  );
}
