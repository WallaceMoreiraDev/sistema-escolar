import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Loader2, Megaphone, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { NoticeDTO } from '@shared/types';
import { CreateGremioNoticeInput, createGremioNoticeSchema } from '@shared/schemas/gremioSchema';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { useNotices } from '@/features/mural/hooks/useNotices';
import { useCreateGremioNotice, useDeleteGremioNotice } from '../../hooks/useGremio';
import { resolveGremioFriendlyError } from '../../utils/gremioErrors';

const MAX_TITLE_CHARS = 120;
const MAX_MSG_CHARS = 1500;

/**
 * Sub-aba Avisos do Painel do Grêmio:
 * publicação de comunicados (sem limpar em caso de erro), listagem paginada (5/página) e exclusão via ConfirmModal.
 */
export function GremioNoticesTab() {
  const [noticePage, setNoticePage] = useState(1);
  const [noticeToDelete, setNoticeToDelete] = useState<NoticeDTO | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const { data: gremioNoticesResponse, isLoading: isLoadingNotices } = useNotices(
    noticePage,
    'gremio'
  );
  const createNoticeMutation = useCreateGremioNotice();
  const deleteNoticeMutation = useDeleteGremioNotice();

  const noticeForm = useForm<CreateGremioNoticeInput>({
    resolver: zodResolver(createGremioNoticeSchema),
    defaultValues: {
      titulo: '',
      mensagem: '',
      badgeDestaque: 'Informativo',
      links: [],
    },
  });

  const tituloValue = noticeForm.watch('titulo') || '';
  const mensagemValue = noticeForm.watch('mensagem') || '';

  const handleCreateNotice = noticeForm.handleSubmit(async (values) => {
    setFormError(null);
    try {
      await createNoticeMutation.mutateAsync(values);
      noticeForm.reset({
        titulo: '',
        mensagem: '',
        badgeDestaque: 'Informativo',
        links: [],
      });
      toast.success('Comunicado publicado no espaço do Grêmio.');
    } catch (err) {
      const msg = resolveGremioFriendlyError(err, 'Erro ao publicar comunicado.');
      setFormError(msg);
      toast.error(msg);
    }
  });

  const handleConfirmDeleteNotice = async () => {
    if (!noticeToDelete) return;
    try {
      await deleteNoticeMutation.mutateAsync(noticeToDelete.id);
      toast.success('Comunicado excluído.');
      setNoticeToDelete(null);
    } catch (err) {
      const msg = resolveGremioFriendlyError(err, 'Erro ao excluir comunicado.');
      toast.error(msg);
      setNoticeToDelete(null);
    }
  };

  const gremioNotices = gremioNoticesResponse?.data || [];
  const noticesTotalPages = gremioNoticesResponse?.meta?.pagination?.totalPages || 1;

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleCreateNotice}
        className="p-4 rounded-2xl border border-border/80 bg-card/60 space-y-4"
      >
        <h3 className="text-sm font-bold text-foreground">Publicar Comunicado do Grêmio</h3>
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_160px] gap-3">
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-semibold text-muted-foreground">Título</span>
              <span className="text-[11px] font-semibold text-muted-foreground">
                {tituloValue.length}/{MAX_TITLE_CHARS}
              </span>
            </div>
            <input
              {...noticeForm.register('titulo')}
              maxLength={MAX_TITLE_CHARS}
              placeholder="Título do comunicado ou campanha"
              className="w-full px-3.5 py-2.5 rounded-xl bg-background/80 border border-border text-xs text-foreground"
            />
            {noticeForm.formState.errors.titulo && (
              <p className="text-[11px] text-destructive mt-1">
                {noticeForm.formState.errors.titulo.message}
              </p>
            )}
          </div>
          <div>
            <span className="block text-[11px] font-semibold text-muted-foreground mb-1">
              Destaque
            </span>
            <select
              {...noticeForm.register('badgeDestaque')}
              className="w-full px-3 py-2.5 rounded-xl bg-background/80 border border-border text-xs text-foreground"
            >
              <option value="Informativo">Informativo</option>
              <option value="Evento">Evento</option>
              <option value="Urgente">Urgente</option>
            </select>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-semibold text-muted-foreground">Mensagem</span>
            <span className="text-[11px] font-semibold text-muted-foreground">
              {mensagemValue.length}/{MAX_MSG_CHARS}
            </span>
          </div>
          <textarea
            {...noticeForm.register('mensagem')}
            rows={4}
            maxLength={MAX_MSG_CHARS}
            placeholder="Escreva os detalhes do comunicado para todos os estudantes..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-background/80 border border-border text-xs text-foreground resize-none"
          />
          {noticeForm.formState.errors.mensagem && (
            <p className="text-[11px] text-destructive mt-1">
              {noticeForm.formState.errors.mensagem.message}
            </p>
          )}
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
            disabled={createNoticeMutation.isPending}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold shadow-sm shadow-primary/20 cursor-pointer disabled:opacity-50 transition-all active:scale-95"
          >
            {createNoticeMutation.isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Megaphone className="w-3.5 h-3.5" />
            )}
            <span>
              {createNoticeMutation.isPending ? 'Publicando...' : 'Publicar Aviso'}
            </span>
          </button>
        </div>
      </form>

      <div className="space-y-2.5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Avisos Publicados pelo Grêmio
        </h3>
        {isLoadingNotices ? (
          <div className="space-y-2 animate-pulse">
            <div className="h-14 rounded-xl bg-muted/60" />
            <div className="h-14 rounded-xl bg-muted/60" />
          </div>
        ) : gremioNotices.length === 0 ? (
          <p className="text-xs text-muted-foreground py-4 text-center">
            Nenhum aviso publicado pelo Grêmio ainda.
          </p>
        ) : (
          <>
            {gremioNotices.map((n: NoticeDTO) => (
              <div
                key={n.id}
                className="p-3.5 rounded-2xl border border-border/70 bg-card/50 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-foreground truncate">{n.titulo}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {n.badgeDestaque} · {new Date(n.dataPostagem).toLocaleDateString('pt-BR')}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setNoticeToDelete(n)}
                  className="p-2 rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors shrink-0 cursor-pointer"
                  aria-label={`Excluir aviso ${n.titulo}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}

            {noticesTotalPages > 1 && (
              <div className="flex items-center justify-between pt-2 text-xs">
                <button
                  type="button"
                  disabled={noticePage <= 1}
                  onClick={() => setNoticePage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded-lg border border-border text-foreground hover:bg-muted/60 disabled:opacity-40 cursor-pointer"
                >
                  Anterior
                </button>
                <span className="text-muted-foreground font-semibold">
                  Página {noticePage} de {noticesTotalPages}
                </span>
                <button
                  type="button"
                  disabled={noticePage >= noticesTotalPages}
                  onClick={() => setNoticePage((p) => Math.min(noticesTotalPages, p + 1))}
                  className="px-3 py-1.5 rounded-lg border border-border text-foreground hover:bg-muted/60 disabled:opacity-40 cursor-pointer"
                >
                  Próxima
                </button>
              </div>
            )}
          </>
        )}
      </div>

      <ConfirmModal
        isOpen={Boolean(noticeToDelete)}
        title="Excluir Comunicado"
        message={`Tem certeza que deseja excluir o comunicado "${noticeToDelete?.titulo ?? ''}"?`}
        confirmText="Excluir"
        cancelText="Cancelar"
        isDestructive
        isLoading={deleteNoticeMutation.isPending}
        onConfirm={() => void handleConfirmDeleteNotice()}
        onCancel={() => setNoticeToDelete(null)}
      />
    </div>
  );
}
