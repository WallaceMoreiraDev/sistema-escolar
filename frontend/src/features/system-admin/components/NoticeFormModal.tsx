import { useState, useEffect } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  X,
  Plus,
  Trash2,
  Megaphone,
  AlertTriangle,
  ExternalLink,
  Loader2,
} from 'lucide-react';
import {
  avisoRemetenteEnum,
  avisoBadgeEnum,
  noticeLinkSchema,
} from '@shared/schemas/noticeSchema';
import { NoticeAttachmentDTO, NoticeDTO } from '@shared/types';
import {
  useCreateNotice,
  useUpdateNotice,
  useUploadNoticeAttachment,
  useDeleteNoticeAttachment,
} from '../../mural/hooks/useNotices';
import { FileDropzone } from '@/components/ui/FileDropzone';
import type { AttachmentItemSummary } from '@/utils/attachmentUtils';
import { ApiError } from '@/utils/apiError';
import { getErrorMessage } from '@/utils/errorMessages';

const noticeFormSchema = z.object({
  titulo: z
    .string({ required_error: 'O título é obrigatório.' })
    .trim()
    .min(5, 'O título deve ter no mínimo 5 caracteres.')
    .max(255, 'O título deve ter no máximo 255 caracteres.'),
  mensagem: z
    .string({ required_error: 'A mensagem é obrigatória.' })
    .trim()
    .min(10, 'A mensagem deve ter no mínimo 10 caracteres.')
    .max(5000, 'A mensagem deve ter no máximo 5000 caracteres.'),
  remetente: avisoRemetenteEnum,
  badgeDestaque: avisoBadgeEnum,
  links: z.array(noticeLinkSchema).max(2, 'No máximo 2 links são permitidos.'),
});

type NoticeFormValues = z.infer<typeof noticeFormSchema>;

interface NoticeFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  noticeToEdit?: NoticeDTO | null;
}

export function NoticeFormModal({ isOpen, onClose, noticeToEdit }: NoticeFormModalProps) {
  const createMutation = useCreateNotice();
  const updateMutation = useUpdateNotice();
  const uploadAttachmentMutation = useUploadNoticeAttachment();
  const deleteAttachmentMutation = useDeleteNoticeAttachment();

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  const [existingAttachments, setExistingAttachments] = useState<NoticeAttachmentDTO[]>([]);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);

  const {
    register,
    handleSubmit,
    reset,
    control,
    setValue,
    formState: { errors },
  } = useForm<NoticeFormValues>({
    resolver: zodResolver(noticeFormSchema),
    defaultValues: {
      titulo: '',
      mensagem: '',
      remetente: undefined,
      badgeDestaque: undefined,
      links: [],
    },
  });

  const {
    fields: linkFields,
    append: appendLink,
    remove: removeLink,
  } = useFieldArray({
    control,
    name: 'links',
  });

  useEffect(() => {
    if (isOpen) {
      setErrorMessage(null);
      setPendingFiles([]);

      if (noticeToEdit) {
        setValue('titulo', noticeToEdit.titulo);
        setValue('mensagem', noticeToEdit.mensagem);
        setValue('remetente', noticeToEdit.remetente);
        setValue('badgeDestaque', noticeToEdit.badgeDestaque);
        setValue(
          'links',
          noticeToEdit.links && noticeToEdit.links.length > 0
            ? noticeToEdit.links.map((l) => ({ titulo: l.titulo, url: l.url }))
            : []
        );
        setExistingAttachments(noticeToEdit.anexos || []);
      } else {
        reset({
          titulo: '',
          mensagem: '',
          remetente: undefined,
          badgeDestaque: undefined,
          links: [],
        });
        setExistingAttachments([]);
      }
    } else {
      setPendingFiles([]);
    }
  }, [isOpen, noticeToEdit, setValue, reset]);

  if (!isOpen) return null;

  const isBusy =
    isSubmitting ||
    isCompressing ||
    uploadAttachmentMutation.isPending ||
    deleteAttachmentMutation.isPending;

  const handleDeleteExistingAttachment = async (anexo: AttachmentItemSummary) => {
    if (!noticeToEdit) return;
    setErrorMessage(null);
    try {
      await deleteAttachmentMutation.mutateAsync({
        noticeId: noticeToEdit.id,
        anexoId: anexo.id,
      });
      setExistingAttachments((prev) => prev.filter((item) => item.id !== anexo.id));
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(
          err.code === 'CONTENT_POLICY_VIOLATION' && err.message
            ? err.message
            : getErrorMessage(err.code, err.message)
        );
      } else {
        setErrorMessage('Não foi possível excluir o anexo selecionado.');
      }
    }
  };

  const onSubmit = async (data: NoticeFormValues) => {
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      let targetNoticeId: string;

      if (noticeToEdit) {
        await updateMutation.mutateAsync({ id: noticeToEdit.id, data });
        targetNoticeId = noticeToEdit.id;
      } else {
        const createdNotice = await createMutation.mutateAsync(data);
        targetNoticeId = createdNotice.id;
      }

      // Upload sequencial dos novos anexos físicos (cota cumulativa de 5 MB)
      if (pendingFiles.length > 0) {
        for (const file of pendingFiles) {
          await uploadAttachmentMutation.mutateAsync({
            noticeId: targetNoticeId,
            file,
          });
        }
      }

      setPendingFiles([]);
      reset();
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(
          err.code === 'CONTENT_POLICY_VIOLATION' && err.message
            ? err.message
            : getErrorMessage(err.code, err.message)
        );
      } else {
        setErrorMessage('Ocorreu um erro ao salvar o comunicado. Tente novamente.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className="glass-panel w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col max-h-[90vh] bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho do Modal */}
        <div className="p-6 border-b border-slate-200/50 dark:border-slate-800/50 flex justify-between items-center bg-slate-50/50 dark:bg-slate-900/50 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-primary/10 text-primary flex items-center justify-center font-bold">
              <Megaphone className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                {noticeToEdit ? 'Editar Aviso Geral' : 'Novo Aviso Geral'}
              </h2>
              <p className="text-xs text-slate-500">
                Comunicado oficial visível para todos os alunos no Mural.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors bg-white dark:bg-slate-800 rounded-full shadow-sm border border-slate-200 dark:border-slate-700 active:scale-95 disabled:opacity-50 cursor-pointer"
            aria-label="Fechar formulário"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Formulário com Scroll */}
        <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-6 overflow-y-auto flex-1">
          {/* Banner de Feedback / Moderação */}
          {errorMessage && (
            <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-400 text-sm flex items-start gap-2.5 animate-in fade-in">
              <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
              <span className="font-medium leading-relaxed">{errorMessage}</span>
            </div>
          )}

          {/* Remetente e Badge */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label className="text-sm font-bold text-slate-700 dark:text-slate-300">
                Remetente Oficial
              </label>
              <select
                {...register('remetente')}
                disabled={isBusy}
                className="w-full bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all font-medium text-slate-800 dark:text-slate-200 disabled:opacity-50"
              >
                <option value="">Selecione...</option>
                <option value="Diretoria ETEC">Diretoria ETEC</option>
                <option value="Coordenação">Coordenação</option>
                <option value="Administração da Plataforma">Administração da Plataforma</option>
              </select>
              {errors.remetente && (
                <span className="text-xs font-bold text-red-500">{errors.remetente.message}</span>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-bold text-slate-700 dark:text-slate-300">
                Badge de Destaque
              </label>
              <select
                {...register('badgeDestaque')}
                disabled={isBusy}
                className="w-full bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all font-medium text-slate-800 dark:text-slate-200 disabled:opacity-50"
              >
                <option value="">Selecione...</option>
                <option value="Urgente">Urgente (Vermelho)</option>
                <option value="Informativo">Informativo (Azul)</option>
                <option value="Evento">Evento (Verde)</option>
              </select>
              {errors.badgeDestaque && (
                <span className="text-xs font-bold text-red-500">
                  {errors.badgeDestaque.message}
                </span>
              )}
            </div>
          </div>

          {/* Título */}
          <div className="space-y-1.5">
            <label className="text-sm font-bold text-slate-700 dark:text-slate-300">
              Título do Comunicado
            </label>
            <input
              type="text"
              {...register('titulo')}
              disabled={isBusy}
              placeholder="Ex: Semana Acadêmica de Tecnologia e Inovação"
              className="w-full bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all font-medium text-slate-800 dark:text-slate-200 disabled:opacity-50"
            />
            {errors.titulo && (
              <span className="text-xs font-bold text-red-500">{errors.titulo.message}</span>
            )}
          </div>

          {/* Mensagem */}
          <div className="space-y-1.5">
            <label className="text-sm font-bold text-slate-700 dark:text-slate-300">
              Conteúdo / Mensagem
            </label>
            <textarea
              {...register('mensagem')}
              disabled={isBusy}
              placeholder="Digite todos os detalhes e orientações do aviso..."
              rows={4}
              className="w-full bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all resize-none font-medium text-slate-800 dark:text-slate-200 disabled:opacity-50"
            />
            {errors.mensagem && (
              <span className="text-xs font-bold text-red-500">{errors.mensagem.message}</span>
            )}
          </div>

          {/* Seção de Links Institucionais (Até 2 links) */}
          <div className="space-y-3 pt-2 border-t border-slate-200/60 dark:border-slate-800/60">
            <div className="flex items-center justify-between">
              <label className="text-sm font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                <ExternalLink className="w-4 h-4 text-primary" />
                Links Institucionais e Documentos (Até 2)
              </label>
              <button
                type="button"
                onClick={() => appendLink({ titulo: '', url: '' })}
                disabled={linkFields.length >= 2 || isBusy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-primary/10 text-primary hover:bg-primary/20 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Adicionar Link
              </button>
            </div>

            {linkFields.length === 0 ? (
              <div className="p-4 rounded-2xl bg-slate-50/60 dark:bg-slate-900/30 border border-slate-100 dark:border-slate-800 text-center text-xs text-slate-400 font-medium">
                Nenhum link adicionado. Você pode incluir até 2 links externos (ex: formulários,
                editais ou cronogramas).
              </div>
            ) : (
              <div className="space-y-3">
                {linkFields.map((field, index) => (
                  <div
                    key={field.id}
                    className="p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                        Link #{index + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeLink(index)}
                        disabled={isBusy}
                        className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                        title="Remover link"
                        aria-label="Remover link"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <input
                          type="text"
                          {...register(`links.${index}.titulo`)}
                          disabled={isBusy}
                          placeholder="Título (ex: Edital Oficial)"
                          className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-primary focus:border-transparent font-medium disabled:opacity-50"
                        />
                        {errors.links?.[index]?.titulo && (
                          <span className="text-[11px] font-bold text-red-500 block">
                            {errors.links[index]?.titulo?.message}
                          </span>
                        )}
                      </div>

                      <div className="space-y-1">
                        <input
                          type="url"
                          {...register(`links.${index}.url`)}
                          disabled={isBusy}
                          placeholder="URL (https://...)"
                          className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-primary focus:border-transparent font-medium disabled:opacity-50"
                        />
                        {errors.links?.[index]?.url && (
                          <span className="text-[11px] font-bold text-red-500 block">
                            {errors.links[index]?.url?.message}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Seção Unificada de Múltiplos Anexos com Drag-and-Drop (14 formatos, 5 MB cumulativos) */}
          <FileDropzone
            label="Anexos do Comunicado (Imagens, PDFs, Office, Planilhas, TXT e ZIP)"
            existingAttachments={existingAttachments}
            pendingFiles={pendingFiles}
            onAddPendingFiles={(files) => setPendingFiles((prev) => [...prev, ...files])}
            onRemovePendingFile={(idx) =>
              setPendingFiles((prev) => prev.filter((_, i) => i !== idx))
            }
            onDeleteExistingAttachment={noticeToEdit ? handleDeleteExistingAttachment : undefined}
            isDeletingExisting={deleteAttachmentMutation.isPending}
            disabled={isSubmitting || uploadAttachmentMutation.isPending}
            onCompressingChange={setIsCompressing}
          />

          {/* Rodapé com Ações */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-3 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={isBusy}
              className="px-5 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold rounded-xl transition-all text-sm disabled:opacity-50 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isBusy}
              className="px-6 py-2.5 bg-primary hover:bg-primary/90 text-white font-bold rounded-xl flex items-center justify-center gap-2 transition-all disabled:opacity-50 min-w-[140px] text-sm shadow-md shadow-primary/20 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>
                    {uploadAttachmentMutation.isPending ? 'Enviando anexos...' : 'Salvando...'}
                  </span>
                </>
              ) : isCompressing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Otimizando...</span>
                </>
              ) : (
                'Salvar Aviso'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
