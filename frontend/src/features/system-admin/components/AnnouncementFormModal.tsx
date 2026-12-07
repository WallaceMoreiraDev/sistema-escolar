import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  AlertTriangle,
  CalendarClock,
  LayoutTemplate,
  Link2,
  Loader2,
  X,
} from 'lucide-react';
import type {
  CreatePlatformAnnouncementPayload,
  PlatformAnnouncementDTO,
  UpdatePlatformAnnouncementPayload,
} from '@shared/types';
import {
  announcementAudienceEnum,
  announcementCtaUrlSchema,
  announcementStyleEnum,
  announcementTypeEnum,
} from '@shared/schemas/platformAnnouncementSchema';
import { useActiveClasses } from '../hooks/useActiveClasses';
import {
  useCreateAnnouncement,
  useUpdateAnnouncement,
} from '../hooks/usePlatformAnnouncements';
import { ApiError } from '@/utils/apiError';
import { getErrorMessage } from '@/utils/errorMessages';

const announcementFormSchema = z
  .object({
    tipo: announcementTypeEnum,
    estilo: announcementStyleEnum,
    titulo: z
      .string({ required_error: 'O título é obrigatório.' })
      .trim()
      .min(3, 'O título deve ter no mínimo 3 caracteres.')
      .max(120, 'O título deve ter no máximo 120 caracteres.'),
    mensagem: z
      .string({ required_error: 'A mensagem é obrigatória.' })
      .trim()
      .min(5, 'A mensagem deve ter no mínimo 5 caracteres.')
      .max(1500, 'A mensagem deve ter no máximo 1500 caracteres.'),
    ctaLabel: z
      .string()
      .trim()
      .refine(
        (val) => val.length === 0 || (val.length >= 2 && val.length <= 40),
        'O texto do botão deve ter entre 2 e 40 caracteres.'
      ),
    ctaUrl: z
      .string()
      .trim()
      .refine(
        (val) => val.length === 0 || announcementCtaUrlSchema.safeParse(val).success,
        'A URL deve iniciar com https:// ou ser uma rota interna /app/... válida.'
      ),
    publicoAlvo: announcementAudienceEnum,
    turmaId: z.string(),
    dispensavel: z.boolean(),
    ativo: z.boolean(),
    expiraEmLocal: z.string(),
  })
  .superRefine((data, ctx) => {
    if (data.publicoAlvo === 'TURMA_ESPECIFICA' && !data.turmaId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['turmaId'],
        message: 'Selecione uma turma quando o público-alvo for Turma específica.',
      });
    }

    const hasLabel = Boolean(data.ctaLabel.trim());
    const hasUrl = Boolean(data.ctaUrl.trim());
    if (hasLabel !== hasUrl) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [hasLabel ? 'ctaUrl' : 'ctaLabel'],
        message: 'Texto e URL do botão devem ser preenchidos em conjunto.',
      });
    }

    if (data.expiraEmLocal && Number.isNaN(new Date(data.expiraEmLocal).getTime())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['expiraEmLocal'],
        message: 'Data e hora de expiração inválidas.',
      });
    }
  });

type AnnouncementFormValues = z.infer<typeof announcementFormSchema>;

interface AnnouncementFormModalProps {
  onClose: () => void;
  announcementToEdit?: PlatformAnnouncementDTO | null;
}

/**
 * Converte ISO UTC vindo da API para o formato `YYYY-MM-DDTHH:mm` esperado por `<input type="datetime-local" />`
 * no fuso horário local do usuário.
 */
function formatUtcIsoToLocalInput(isoDate: string | null): string {
  if (!isoDate) return '';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return '';

  const pad = (n: number) => String(n).padStart(2, '0');
  return `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())}T${pad(
    parsed.getHours()
  )}:${pad(parsed.getMinutes())}`;
}

/**
 * Modal de criação e edição de Banners e Modais dinâmicos da plataforma (CMS Admin).
 */
export function AnnouncementFormModal({
  onClose,
  announcementToEdit,
}: AnnouncementFormModalProps) {
  const createMutation = useCreateAnnouncement();
  const updateMutation = useUpdateAnnouncement();
  const { data: classesResponse, isLoading: isLoadingClasses } = useActiveClasses(1, 50);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const isEditing = Boolean(announcementToEdit);
  const isSubmitting = createMutation.isPending || updateMutation.isPending;
  const activeClasses = classesResponse?.data ?? [];

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<AnnouncementFormValues>({
    resolver: zodResolver(announcementFormSchema),
    defaultValues: {
      tipo: announcementToEdit?.tipo ?? 'BANNER',
      estilo: announcementToEdit?.estilo ?? 'info',
      titulo: announcementToEdit?.titulo ?? '',
      mensagem: announcementToEdit?.mensagem ?? '',
      ctaLabel: announcementToEdit?.ctaLabel ?? '',
      ctaUrl: announcementToEdit?.ctaUrl ?? '',
      publicoAlvo: announcementToEdit?.publicoAlvo ?? 'TODOS',
      turmaId: announcementToEdit?.turmaId ?? '',
      dispensavel: announcementToEdit?.dispensavel ?? true,
      ativo: announcementToEdit?.ativo ?? true,
      expiraEmLocal: formatUtcIsoToLocalInput(announcementToEdit?.expiraEm ?? null),
    },
  });

  const publicoAlvo = watch('publicoAlvo');
  const expiraEmLocal = watch('expiraEmLocal');

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSubmitting, onClose]);

  const onSubmit = async (values: AnnouncementFormValues) => {
    setSubmitError(null);

    const normalizedCtaLabel = values.ctaLabel.trim() || null;
    const normalizedCtaUrl = values.ctaUrl.trim() || null;
    const normalizedTurmaId =
      values.publicoAlvo === 'TURMA_ESPECIFICA' ? values.turmaId || null : null;
    const normalizedExpiraEm = values.expiraEmLocal
      ? new Date(values.expiraEmLocal).toISOString()
      : null;

    try {
      if (announcementToEdit) {
        const updatePayload: UpdatePlatformAnnouncementPayload = {
          tipo: values.tipo,
          estilo: values.estilo,
          titulo: values.titulo.trim(),
          mensagem: values.mensagem.trim(),
          ctaLabel: normalizedCtaLabel,
          ctaUrl: normalizedCtaUrl,
          publicoAlvo: values.publicoAlvo,
          turmaId: normalizedTurmaId,
          dispensavel: values.dispensavel,
          ativo: values.ativo,
          expiraEm: normalizedExpiraEm,
        };
        await updateMutation.mutateAsync({
          id: announcementToEdit.id,
          payload: updatePayload,
        });
      } else {
        const createPayload: CreatePlatformAnnouncementPayload = {
          tipo: values.tipo,
          estilo: values.estilo,
          titulo: values.titulo.trim(),
          mensagem: values.mensagem.trim(),
          ctaLabel: normalizedCtaLabel,
          ctaUrl: normalizedCtaUrl,
          publicoAlvo: values.publicoAlvo,
          turmaId: normalizedTurmaId,
          dispensavel: values.dispensavel,
          ativo: values.ativo,
          expiraEm: normalizedExpiraEm,
        };
        await createMutation.mutateAsync(createPayload);
      }
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setSubmitError(getErrorMessage(err.code, err.message));
      } else {
        setSubmitError('Não foi possível salvar o comunicado. Verifique os campos e tente novamente.');
      }
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-6 overflow-hidden">
      <div
        className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200"
        onClick={isSubmitting ? undefined : onClose}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="announcement-modal-title"
        className="relative w-full max-w-2xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl animate-in zoom-in-95 duration-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="flex-none p-5 sm:p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <LayoutTemplate className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="announcement-modal-title"
                className="text-lg sm:text-xl font-black text-slate-900 dark:text-white leading-tight truncate"
              >
                {isEditing ? 'Editar Comunicado Dinâmico' : 'Novo Comunicado Dinâmico'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Configure banners no Dashboard ou modais segmentados em tempo real.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white transition-colors shrink-0 disabled:opacity-50 cursor-pointer"
            aria-label="Fechar modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Corpo com Scroll */}
        <form
          id="platform-announcement-form"
          onSubmit={handleSubmit(onSubmit)}
          className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5"
        >
          {submitError && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 text-xs sm:text-sm font-semibold flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          {/* Tipo e Estilo */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="announcement-tipo"
                className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Tipo de Exibição *
              </label>
              <select
                id="announcement-tipo"
                {...register('tipo')}
                disabled={isSubmitting}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-900 dark:text-white text-sm font-semibold outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="BANNER">Banner (Faixa no Dashboard)</option>
                <option value="MODAL">Modal (Popup de Destaque)</option>
              </select>
              {errors.tipo && (
                <p className="text-xs font-bold text-rose-500 mt-1">{errors.tipo.message}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="announcement-estilo"
                className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Estilo Visual *
              </label>
              <select
                id="announcement-estilo"
                {...register('estilo')}
                disabled={isSubmitting}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-900 dark:text-white text-sm font-semibold outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="info">Informativo (Azul)</option>
                <option value="destaque">Destaque (Vermelho Primário)</option>
                <option value="alerta">Atenção / Alerta (Âmbar)</option>
              </select>
              {errors.estilo && (
                <p className="text-xs font-bold text-rose-500 mt-1">{errors.estilo.message}</p>
              )}
            </div>
          </div>

          {/* Título */}
          <div>
            <label
              htmlFor="announcement-titulo"
              className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5"
            >
              Título *
            </label>
            <input
              id="announcement-titulo"
              type="text"
              maxLength={120}
              placeholder="Ex: Pesquisa rápida de satisfação do Prumo"
              disabled={isSubmitting}
              {...register('titulo')}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-900 dark:text-white text-sm font-medium outline-none focus:ring-2 focus:ring-primary"
            />
            {errors.titulo && (
              <p className="text-xs font-bold text-rose-500 mt-1">{errors.titulo.message}</p>
            )}
          </div>

          {/* Mensagem */}
          <div>
            <label
              htmlFor="announcement-mensagem"
              className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5"
            >
              Mensagem *
            </label>
            <textarea
              id="announcement-mensagem"
              rows={3}
              maxLength={1500}
              placeholder="Escreva uma mensagem clara e objetiva para o público selecionado..."
              disabled={isSubmitting}
              {...register('mensagem')}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-900 dark:text-white text-sm font-medium outline-none focus:ring-2 focus:ring-primary resize-y"
            />
            {errors.mensagem && (
              <p className="text-xs font-bold text-rose-500 mt-1">{errors.mensagem.message}</p>
            )}
          </div>

          {/* Público-Alvo + Turma Específica */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className={publicoAlvo === 'TURMA_ESPECIFICA' ? '' : 'sm:col-span-2'}>
              <label
                htmlFor="announcement-publico"
                className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Público-Alvo *
              </label>
              <select
                id="announcement-publico"
                {...register('publicoAlvo')}
                disabled={isSubmitting}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-900 dark:text-white text-sm font-semibold outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="TODOS">Todos os alunos</option>
                <option value="COM_TURMA">Apenas com turma</option>
                <option value="SEM_TURMA">Apenas sem turma</option>
                <option value="APENAS_LIDERES">Apenas líderes</option>
                <option value="TURMA_ESPECIFICA">Turma específica</option>
              </select>
              {errors.publicoAlvo && (
                <p className="text-xs font-bold text-rose-500 mt-1">
                  {errors.publicoAlvo.message}
                </p>
              )}
            </div>

            {publicoAlvo === 'TURMA_ESPECIFICA' && (
              <div>
                <label
                  htmlFor="announcement-turma"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5"
                >
                  Selecione a Turma *
                </label>
                <select
                  id="announcement-turma"
                  {...register('turmaId')}
                  disabled={isSubmitting || isLoadingClasses}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-900 dark:text-white text-sm font-semibold outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="">
                    Escolha uma turma
                  </option>
                  {activeClasses.map((turma) => (
                    <option key={turma.id} value={turma.id}>
                      {turma.nomeOficial} ({turma.turno})
                    </option>
                  ))}
                </select>
                {errors.turmaId && (
                  <p className="text-xs font-bold text-rose-500 mt-1">
                    {errors.turmaId.message}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Botão de Ação (Opcional) */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/60 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              <Link2 className="w-4 h-4 text-primary" />
              <span>Botão de Ação (Opcional)</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="announcement-cta-label"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1"
                >
                  Texto do botão
                </label>
                <input
                  id="announcement-cta-label"
                  type="text"
                  maxLength={40}
                  placeholder="Ex: Acessar formulário"
                  disabled={isSubmitting}
                  {...register('ctaLabel')}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs sm:text-sm outline-none focus:ring-2 focus:ring-primary"
                />
                {errors.ctaLabel && (
                  <p className="text-xs font-bold text-rose-500 mt-1">
                    {errors.ctaLabel.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="announcement-cta-url"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1"
                >
                  Destino (`https://...` ou `/app/...`)
                </label>
                <input
                  id="announcement-cta-url"
                  type="text"
                  maxLength={500}
                  placeholder="https://... ou /app/mural"
                  disabled={isSubmitting}
                  {...register('ctaUrl')}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs sm:text-sm outline-none focus:ring-2 focus:ring-primary"
                />
                {errors.ctaUrl && (
                  <p className="text-xs font-bold text-rose-500 mt-1">{errors.ctaUrl.message}</p>
                )}
              </div>
            </div>
          </div>

          {/* Opções e Expiração */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
            <div className="space-y-2.5 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/60">
              <label className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  {...register('dispensavel')}
                  disabled={isSubmitting}
                  className="w-4 h-4 rounded text-primary focus:ring-primary accent-primary cursor-pointer"
                />
                <span>Usuário pode fechar / dispensar</span>
              </label>

              <label className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  {...register('ativo')}
                  disabled={isSubmitting}
                  className="w-4 h-4 rounded text-primary focus:ring-primary accent-primary cursor-pointer"
                />
                <span>Publicado imediatamente (Ativo)</span>
              </label>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/60 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="announcement-expira"
                  className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5"
                >
                  <CalendarClock className="w-3.5 h-3.5 text-primary" />
                  <span>Expira em (Opcional)</span>
                </label>
                {expiraEmLocal && (
                  <button
                    type="button"
                    onClick={() => setValue('expiraEmLocal', '')}
                    disabled={isSubmitting}
                    className="text-[11px] font-bold text-primary hover:underline cursor-pointer"
                  >
                    Limpar data
                  </button>
                )}
              </div>
              <input
                id="announcement-expira"
                type="datetime-local"
                disabled={isSubmitting}
                {...register('expiraEmLocal')}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs sm:text-sm outline-none focus:ring-2 focus:ring-primary"
              />
              {errors.expiraEmLocal && (
                <p className="text-xs font-bold text-rose-500">
                  {errors.expiraEmLocal.message}
                </p>
              )}
            </div>
          </div>
        </form>

        {/* Rodapé */}
        <div className="flex-none p-4 sm:p-5 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-3 bg-slate-50/70 dark:bg-slate-900/90">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-bold text-xs sm:text-sm transition-colors disabled:opacity-50 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="platform-announcement-form"
            disabled={isSubmitting}
            className="px-6 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-white font-bold text-xs sm:text-sm shadow-md shadow-primary/20 transition-all active:scale-95 disabled:opacity-50 inline-flex items-center gap-2 cursor-pointer"
          >
            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>
              {isSubmitting
                ? 'Salvando...'
                : isEditing
                ? 'Salvar Alterações'
                : 'Publicar Comunicado'}
            </span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
