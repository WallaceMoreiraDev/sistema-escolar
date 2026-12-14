import { useEffect, useState } from 'react';
import { useForm, useFieldArray, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { createPortal } from 'react-dom';
import {
  X,
  AlertTriangle,
  ExternalLink,
  Plus,
  Trash2,
  Loader2,
} from 'lucide-react';
import {
  useCreateEvent,
  useUpdateEvent,
  useUploadAttachment,
  useDeleteAttachment,
} from '../hooks/useClassEvents';
import {
  EventDTO,
  CreateEventPayload,
  EventAttachmentDTO,
  ExtractedEventDraftDTO,
} from '@shared/types';
import { FileDropzone } from '@/components/ui/FileDropzone';
import type { AttachmentItemSummary } from '@/utils/attachmentUtils';
import { getErrorMessage } from '@/utils/errorMessages';
import { ApiError } from '@/utils/apiError';

/**
 * Converte uma data local `YYYY-MM-DD` (input type="date") para início do dia local (00:00:00.000).
 */
function parseLocalDateInput(dateStr: string): Date | null {
  const parts = dateStr.trim().split('-');
  if (parts.length !== 3) return null;
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return null;
  }
  const date = new Date(year, month - 1, day, 0, 0, 0, 0);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

/**
 * Formata uma data ISO UTC para `YYYY-MM-DD` no fuso horário local do usuário.
 */
function formatUtcToLocalDateInput(isoDate: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const linkItemSchema = z.object({
  titulo: z
    .string({ required_error: 'O título do link é obrigatório.' })
    .trim()
    .min(1, 'O título do link deve ter no mínimo 1 caractere.')
    .max(100, 'O título do link deve ter no máximo 100 caracteres.'),
  url: z
    .string({ required_error: 'A URL do link é obrigatória.' })
    .trim()
    .url('A URL do link deve ser válida (ex: https://...).')
    .max(500, 'A URL do link deve ter no máximo 500 caracteres.'),
});

const eventFormSchema = z
  .object({
    materia: z
      .string({ required_error: 'A matéria é obrigatória.' })
      .trim()
      .min(2, 'A matéria deve ter no mínimo 2 caracteres.')
      .max(100, 'A matéria deve ter no máximo 100 caracteres.'),
    categoria: z.enum(['Prova', 'Trabalho', 'Tarefa', 'Aviso'], {
      errorMap: () => ({ message: 'Selecione uma categoria válida.' }),
    }),
    grupoDestinatario: z.enum(['TODOS', 'TURMA_A', 'TURMA_B']),
    dataHoraLimite: z
      .string({ required_error: 'A data e horário de entrega são obrigatórios.' })
      .min(1, 'A data e horário de entrega são obrigatórios.'),
    dataReferencia: z.string().optional(),
    descricao: z
      .string()
      .trim()
      .max(1000, 'A descrição deve ter no máximo 1000 caracteres.')
      .optional(),
    links: z
      .array(linkItemSchema)
      .max(2, 'No máximo 2 links são permitidos.'),
  })
  .refine(
    (data) => {
      if (!data.dataReferencia || !data.dataReferencia.trim()) return true;
      const refDate = parseLocalDateInput(data.dataReferencia);
      const dueDate = new Date(data.dataHoraLimite);
      if (!refDate || Number.isNaN(dueDate.getTime())) return false;
      return refDate.getTime() <= dueDate.getTime();
    },
    {
      message: 'A data em que a atividade foi passada não pode ser posterior à data de entrega.',
      path: ['dataReferencia'],
    }
  );

type EventFormInput = z.infer<typeof eventFormSchema>;

interface EventFormProps {
  isOpen: boolean;
  onClose: () => void;
  eventToEdit?: EventDTO | null;
  initialDraft?: ExtractedEventDraftDTO | null;
  turmaId?: string;
}

export function EventForm({ isOpen, onClose, eventToEdit, initialDraft, turmaId }: EventFormProps) {
  const createEventMutation = useCreateEvent();
  const updateEventMutation = useUpdateEvent();
  const uploadAttachmentMutation = useUploadAttachment();
  const deleteAttachmentMutation = useDeleteAttachment();

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [existingAttachments, setExistingAttachments] = useState<EventAttachmentDTO[]>([]);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [isCompressing, setIsCompressing] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    control,
    setValue,
    formState: { errors },
  } = useForm<EventFormInput>({
    resolver: zodResolver(eventFormSchema),
    defaultValues: {
      materia: '',
      categoria: 'Tarefa',
      grupoDestinatario: 'TODOS',
      dataHoraLimite: '',
      dataReferencia: '',
      descricao: '',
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

  const watchedDataReferencia = useWatch({ control, name: 'dataReferencia' });

  const handleClose = () => {
    setErrorMessage(null);
    setPendingFiles([]);
    onClose();
  };

  useEffect(() => {
    if (eventToEdit && isOpen) {
      // Converte data ISO UTC para o formato datetime-local no fuso local
      const d = new Date(eventToEdit.dataHoraLimite);
      const pad = (n: number) => String(n).padStart(2, '0');
      const formattedDate = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
      const formattedRefDate = eventToEdit.dataReferencia
        ? formatUtcToLocalDateInput(eventToEdit.dataReferencia)
        : '';

      let initialLinks =
        eventToEdit.links?.map((l) => ({
          titulo: l.titulo,
          url: l.url,
        })) || [];

      // Compatibilidade legada com anexoUrl caso não haja links cadastrados
      if (initialLinks.length === 0 && eventToEdit.anexoUrl) {
        initialLinks = [{ titulo: 'Material de Apoio', url: eventToEdit.anexoUrl }];
      }

      reset({
        materia: eventToEdit.materia,
        categoria: eventToEdit.categoria,
        grupoDestinatario: eventToEdit.grupoDestinatario || 'TODOS',
        dataHoraLimite: formattedDate,
        dataReferencia: formattedRefDate,
        descricao: eventToEdit.descricao || '',
        links: initialLinks,
      });

      setExistingAttachments(eventToEdit.anexos || []);
      setPendingFiles([]);
      setErrorMessage(null);
    } else if (isOpen && !eventToEdit && initialDraft) {
      const pad = (n: number) => String(n).padStart(2, '0');
      let formattedDate = '';
      if (initialDraft.dataHoraLimite) {
        const d = new Date(initialDraft.dataHoraLimite);
        if (!Number.isNaN(d.getTime())) {
          formattedDate = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
        }
      }
      const formattedRefDate = initialDraft.dataReferencia
        ? formatUtcToLocalDateInput(initialDraft.dataReferencia)
        : '';

      reset({
        materia: initialDraft.materia || '',
        categoria: initialDraft.categoria || 'Tarefa',
        grupoDestinatario: initialDraft.grupoDestinatario || 'TODOS',
        dataHoraLimite: formattedDate,
        dataReferencia: formattedRefDate,
        descricao: initialDraft.descricao || '',
        links: initialDraft.links || [],
      });
      setExistingAttachments([]);
      setPendingFiles([]);
      setErrorMessage(null);
    } else if (isOpen && !eventToEdit) {
      reset({
        materia: '',
        categoria: 'Tarefa',
        grupoDestinatario: 'TODOS',
        dataHoraLimite: '',
        dataReferencia: '',
        descricao: '',
        links: [],
      });
      setExistingAttachments([]);
      setPendingFiles([]);
      setErrorMessage(null);
    }
  }, [eventToEdit, initialDraft, isOpen, reset]);

  const handleDeleteExistingAttachment = async (anexo: AttachmentItemSummary) => {
    if (!eventToEdit) return;
    setErrorMessage(null);
    try {
      await deleteAttachmentMutation.mutateAsync({
        eventId: eventToEdit.id,
        anexoId: anexo.id,
      });
      setExistingAttachments((prev) => prev.filter((a) => a.id !== anexo.id));
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(getErrorMessage(err.code, err.message));
      } else {
        setErrorMessage('Erro ao excluir anexo.');
      }
    }
  };

  const isEditing = !!eventToEdit;
  const isPending =
    createEventMutation.isPending ||
    updateEventMutation.isPending ||
    uploadAttachmentMutation.isPending ||
    deleteAttachmentMutation.isPending ||
    isCompressing;

  const onSubmit = async (data: EventFormInput) => {
    setErrorMessage(null);

    // Converte datetime-local para ISO 8601 UTC
    const utcDate = new Date(data.dataHoraLimite).toISOString();

    // Converte dataReferencia (YYYY-MM-DD) para início do dia local em ISO 8601 UTC, ou null se vazio
    let utcRefDate: string | null = null;
    if (data.dataReferencia && data.dataReferencia.trim()) {
      const parsedRef = parseLocalDateInput(data.dataReferencia);
      if (parsedRef) {
        utcRefDate = parsedRef.toISOString();
      }
    }

    const payload: CreateEventPayload = {
      materia: data.materia.trim(),
      categoria: data.categoria,
      grupoDestinatario: data.grupoDestinatario,
      dataHoraLimite: utcDate,
      dataReferencia: utcRefDate,
      descricao: data.descricao?.trim() ? data.descricao.trim() : null,
      links: (data.links || []).filter((l) => l.titulo.trim() && l.url.trim()),
    };

    try {
      let targetEventId: string;

      if (isEditing && eventToEdit) {
        const updateRes = await updateEventMutation.mutateAsync({
          id: eventToEdit.id,
          data: payload,
        });
        targetEventId = updateRes.data.id;
      } else {
        const createRes = await createEventMutation.mutateAsync({
          payload,
          turmaId,
        });
        targetEventId = createRes.data.id;
      }

      // Se houver novos arquivos a serem anexados, realiza upload sequencial
      if (pendingFiles.length > 0) {
        for (const file of pendingFiles) {
          await uploadAttachmentMutation.mutateAsync({
            eventId: targetEventId,
            file,
          });
        }
      }

      handleClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(
          err.code === 'CONTENT_POLICY_VIOLATION' && err.message
            ? err.message
            : getErrorMessage(err.code, err.message)
        );
      } else {
        setErrorMessage(
          isEditing
            ? 'Ocorreu um erro ao atualizar o evento.'
            : 'Ocorreu um erro ao cadastrar o evento.'
        );
      }
    }
  };

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6 overflow-hidden">
      <div
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200"
        onClick={isPending ? undefined : handleClose}
      />

      <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-3xl shadow-2xl p-6 sm:p-8 animate-in zoom-in-95 duration-200 overflow-y-auto max-h-[90vh]">
        <button
          type="button"
          onClick={handleClose}
          disabled={isPending}
          aria-label="Fechar formulário"
          className="absolute top-4 right-4 sm:top-6 sm:right-6 w-8 h-8 flex items-center justify-center rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 transition-colors z-10 disabled:opacity-50 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <h3 className="text-2xl font-black text-slate-900 dark:text-white mb-6">
          {isEditing ? 'Editar Atividade' : 'Cadastrar Nova Atividade'}
        </h3>

        {errorMessage && (
          <div className="mb-5 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-400 text-sm flex items-start gap-2.5 animate-in fade-in">
            <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
            <span className="font-medium leading-relaxed">{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Matéria */}
            <div>
              <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1">
                Matéria *
              </label>
              <input
                {...register('materia')}
                type="text"
                placeholder="Ex: Matemática"
                disabled={isPending}
                className={`w-full px-4 py-2.5 rounded-xl border ${
                  errors.materia
                    ? 'border-red-500'
                    : 'border-slate-200 dark:border-slate-700 focus:border-primary'
                } bg-slate-50 dark:bg-slate-800/50 text-slate-900 dark:text-white outline-none transition-all disabled:opacity-50`}
              />
              {errors.materia && (
                <p className="text-xs text-red-500 mt-1">{errors.materia.message}</p>
              )}
            </div>

            {/* Categoria */}
            <div>
              <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1">
                Categoria *
              </label>
              <select
                {...register('categoria')}
                disabled={isPending}
                className={`w-full px-4 py-2.5 rounded-xl border ${
                  errors.categoria
                    ? 'border-red-500'
                    : 'border-slate-200 dark:border-slate-700 focus:border-primary'
                } bg-slate-50 dark:bg-slate-800/50 text-slate-900 dark:text-white outline-none transition-all appearance-none disabled:opacity-50`}
              >
                <option value="Prova">Prova</option>
                <option value="Trabalho">Trabalho</option>
                <option value="Tarefa">Tarefa</option>
                <option value="Aviso">Aviso</option>
              </select>
              {errors.categoria && (
                <p className="text-xs text-red-500 mt-1">{errors.categoria.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Data e Horário de Entrega (Prazo) */}
            <div>
              <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1">
                Data e Horário de Entrega (Prazo) *
              </label>
              <input
                {...register('dataHoraLimite')}
                type="datetime-local"
                disabled={isPending}
                className={`w-full px-4 py-2.5 rounded-xl border ${
                  errors.dataHoraLimite
                    ? 'border-red-500'
                    : 'border-slate-200 dark:border-slate-700 focus:border-primary'
                } bg-slate-50 dark:bg-slate-800/50 text-slate-900 dark:text-white outline-none transition-all disabled:opacity-50`}
              />
              {errors.dataHoraLimite && (
                <p className="text-xs text-red-500 mt-1">
                  {errors.dataHoraLimite.message}
                </p>
              )}
            </div>

            {/* Passada em (Opcional - dataReferencia) */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300">
                  Passada em (Opcional)
                </label>
                {watchedDataReferencia && (
                  <button
                    type="button"
                    onClick={() => setValue('dataReferencia', '', { shouldValidate: true })}
                    disabled={isPending}
                    className="text-[11px] font-bold text-slate-400 hover:text-rose-500 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    Limpar data
                  </button>
                )}
              </div>
              <input
                {...register('dataReferencia')}
                type="date"
                disabled={isPending}
                className={`w-full px-4 py-2.5 rounded-xl border ${
                  errors.dataReferencia
                    ? 'border-red-500'
                    : 'border-slate-200 dark:border-slate-700 focus:border-primary'
                } bg-slate-50 dark:bg-slate-800/50 text-slate-900 dark:text-white outline-none transition-all disabled:opacity-50`}
              />
              {errors.dataReferencia ? (
                <p className="text-xs text-red-500 mt-1">
                  {errors.dataReferencia.message}
                </p>
              ) : (
                <p className="text-[11px] text-slate-400 mt-1 leading-snug">
                  Opcional: preencha se a atividade foi passada em outro dia (ex: aula remota).
                </p>
              )}
            </div>
          </div>

          {/* Destinatário da Atividade */}
          <div>
            <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1">
              Destinatário da Atividade *
            </label>
            <select
              {...register('grupoDestinatario')}
              disabled={isPending}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:border-primary bg-slate-50 dark:bg-slate-800/50 text-slate-900 dark:text-white outline-none transition-all appearance-none disabled:opacity-50"
            >
              <option value="TODOS">Toda a sala (Geral)</option>
              <option value="TURMA_A">Apenas Turma A</option>
              <option value="TURMA_B">Apenas Turma B</option>
            </select>
            {errors.grupoDestinatario && (
              <p className="text-xs text-red-500 mt-1">
                {errors.grupoDestinatario.message}
              </p>
            )}
          </div>

          {/* Descrição */}
          <div>
            <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1">
              Descrição Detalhada (Opcional)
            </label>
            <textarea
              {...register('descricao')}
              rows={3}
              disabled={isPending}
              placeholder="Ex: Capítulos 4 e 5 do livro didático. Trazer calculadora científica."
              className={`w-full px-4 py-2.5 rounded-xl border ${
                errors.descricao
                  ? 'border-red-500'
                  : 'border-slate-200 dark:border-slate-700 focus:border-primary'
              } bg-slate-50 dark:bg-slate-800/50 text-slate-900 dark:text-white outline-none transition-all resize-none disabled:opacity-50`}
            />
            {errors.descricao && (
              <p className="text-xs text-red-500 mt-1">{errors.descricao.message}</p>
            )}
          </div>

          {/* LINKS EXTERNOS DE APOIO (ATÉ 2 LINKS) */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <label className="text-sm font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <ExternalLink className="w-4 h-4 text-primary" />
                <span>Links Externos de Apoio (Até 2 links)</span>
              </label>
              {linkFields.length < 2 && (
                <button
                  type="button"
                  onClick={() => appendLink({ titulo: '', url: '' })}
                  disabled={isPending}
                  className="text-xs font-bold text-primary hover:text-primary/80 flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary/10 hover:bg-primary/20 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Adicionar Link</span>
                </button>
              )}
            </div>

            {linkFields.length === 0 ? (
              <p className="text-xs text-slate-400 italic">
                Nenhum link externo adicionado. Você pode incluir até 2 links (ex: Google Drive,
                slides).
              </p>
            ) : (
              <div className="space-y-3">
                {linkFields.map((field, index) => (
                  <div
                    key={field.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 space-y-2 relative"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                        Link #{index + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeLink(index)}
                        disabled={isPending}
                        className="p-1 text-slate-400 hover:text-rose-500 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors disabled:opacity-50 cursor-pointer"
                        title="Remover link"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <input
                          {...register(`links.${index}.titulo` as const)}
                          type="text"
                          placeholder="Título (ex: Slides da Aula)"
                          disabled={isPending}
                          className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary transition-all disabled:opacity-50"
                        />
                        {errors.links?.[index]?.titulo && (
                          <p className="text-[11px] text-red-500 mt-0.5">
                            {errors.links[index]?.titulo?.message}
                          </p>
                        )}
                      </div>
                      <div>
                        <input
                          {...register(`links.${index}.url` as const)}
                          type="url"
                          placeholder="URL (https://...)"
                          disabled={isPending}
                          className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary transition-all disabled:opacity-50"
                        />
                        {errors.links?.[index]?.url && (
                          <p className="text-[11px] text-red-500 mt-0.5">
                            {errors.links[index]?.url?.message}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* ANEXOS FÍSICOS UNIFICADOS COM DRAG-AND-DROP (14 FORMATOS, COTA 5 MB) */}
          <FileDropzone
            label="Anexos Físicos (Imagens, PDFs, Office, Planilhas, TXT e ZIP)"
            existingAttachments={isEditing ? existingAttachments : []}
            pendingFiles={pendingFiles}
            onAddPendingFiles={(files) => setPendingFiles((prev) => [...prev, ...files])}
            onRemovePendingFile={(idx) =>
              setPendingFiles((prev) => prev.filter((_, i) => i !== idx))
            }
            onDeleteExistingAttachment={isEditing ? handleDeleteExistingAttachment : undefined}
            isDeletingExisting={deleteAttachmentMutation.isPending}
            disabled={
              createEventMutation.isPending ||
              updateEventMutation.isPending ||
              uploadAttachmentMutation.isPending
            }
            onCompressingChange={setIsCompressing}
          />

          {/* Botões de Ação */}
          <div className="flex justify-end pt-4 mt-6 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={handleClose}
              disabled={isPending}
              className="px-6 py-3 text-slate-500 hover:text-slate-900 dark:hover:text-white font-bold transition-colors mr-2 disabled:opacity-50 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="px-6 py-3 bg-primary hover:bg-primary/90 text-white rounded-xl font-bold flex items-center gap-2 transition-all active:scale-95 disabled:opacity-50 shadow-md cursor-pointer"
            >
              {isPending && <Loader2 className="w-5 h-5 animate-spin" />}
              <span>
                {isCompressing
                  ? 'Comprimindo imagens...'
                  : uploadAttachmentMutation.isPending
                  ? 'Enviando anexos...'
                  : createEventMutation.isPending || updateEventMutation.isPending
                  ? 'Salvando...'
                  : isEditing
                  ? 'Salvar Alterações'
                  : 'Cadastrar Atividade'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
