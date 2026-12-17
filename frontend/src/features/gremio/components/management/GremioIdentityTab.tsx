import { useEffect, useRef, useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Award, Check, ImagePlus, Loader2, Palette, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { GremioProfileDTO, GremioThemeColor } from '@shared/types';
import { UpdateGremioProfileInput, updateGremioProfileSchema } from '@shared/schemas/gremioSchema';
import { SaveActionFooter, type SaveFeedbackStatus } from '@/components/ui/SaveActionFooter';
import {
  useRemoveGremioCover,
  useRemoveGremioLogo,
  useUpdateGremioProfile,
  useUploadGremioCover,
  useUploadGremioLogo,
} from '../../hooks/useGremio';
import { GREMIO_THEMES } from '../../utils/gremioTheme';
import { resolveGremioFriendlyError } from '../../utils/gremioErrors';

interface GremioIdentityTabProps {
  gremio: GremioProfileDTO;
  onDirtyChange: (isDirty: boolean) => void;
}

const MAX_BIO_CHARS = 400;

function toIdentityFormValues(gremio: GremioProfileDTO): UpdateGremioProfileInput {
  return {
    nome: gremio.nome,
    nomeChapa: gremio.nomeChapa || '',
    bio: gremio.bio || '',
    temaCor: gremio.temaCor || 'rubi',
    links: gremio.links || [],
    mostrarPilares: gremio.mostrarPilares,
    pilares: gremio.pilares || [],
    mostrarDiretoria: gremio.mostrarDiretoria,
    mostrarOuvidoria: gremio.mostrarOuvidoria,
    ouvidoriaTitulo: gremio.ouvidoriaTitulo || '',
    ouvidoriaDescricao: gremio.ouvidoriaDescricao || '',
    ouvidoriaUrl: gremio.ouvidoriaUrl || '',
  };
}

/**
 * Sub-aba Identidade do Painel do Grêmio:
 * upload/remoção de Logo e Capa, paleta temática, dados da chapa, bio e links oficiais.
 */
export function GremioIdentityTab({ gremio, onDirtyChange }: GremioIdentityTabProps) {
  const updateProfileMutation = useUpdateGremioProfile();
  const uploadLogoMutation = useUploadGremioLogo();
  const removeLogoMutation = useRemoveGremioLogo();
  const uploadCoverMutation = useUploadGremioCover();
  const removeCoverMutation = useRemoveGremioCover();

  const [saveStatus, setSaveStatus] = useState<SaveFeedbackStatus>('idle');
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const successTimerRef = useRef<number | null>(null);

  const form = useForm<UpdateGremioProfileInput>({
    resolver: zodResolver(updateGremioProfileSchema),
    defaultValues: toIdentityFormValues(gremio),
  });

  const {
    fields: linkFields,
    append: appendLink,
    remove: removeLink,
  } = useFieldArray({
    control: form.control,
    name: 'links',
  });

  const { isDirty } = form.formState;

  useEffect(() => {
    onDirtyChange(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    return () => {
      if (successTimerRef.current !== null) {
        window.clearTimeout(successTimerRef.current);
      }
    };
  }, []);

  const selectedThemeColor = form.watch('temaCor') as GremioThemeColor;
  const bioValue = form.watch('bio') || '';

  const scheduleSuccessClear = () => {
    if (successTimerRef.current !== null) {
      window.clearTimeout(successTimerRef.current);
    }
    successTimerRef.current = window.setTimeout(() => {
      setSaveStatus('idle');
      setSaveMessage(null);
    }, 4000);
  };

  const handleSave = form.handleSubmit(async (values) => {
    setSaveStatus('idle');
    setSaveMessage(null);

    try {
      const updated = await updateProfileMutation.mutateAsync({
        nome: values.nome,
        nomeChapa: values.nomeChapa?.trim() || null,
        bio: values.bio?.trim() || null,
        temaCor: values.temaCor,
        links: values.links || [],
        // Preserva configurações atuais da aba Blocos sem sobrescrever com valores antigos
        mostrarPilares: gremio.mostrarPilares,
        pilares: gremio.pilares || [],
        mostrarDiretoria: gremio.mostrarDiretoria,
        mostrarOuvidoria: gremio.mostrarOuvidoria,
        ouvidoriaTitulo: gremio.ouvidoriaTitulo || null,
        ouvidoriaDescricao: gremio.ouvidoriaDescricao || null,
        ouvidoriaUrl: gremio.ouvidoriaUrl || null,
      });

      form.reset({
        ...toIdentityFormValues(updated),
        nome: values.nome,
        nomeChapa: values.nomeChapa?.trim() || '',
        bio: values.bio?.trim() || '',
        temaCor: values.temaCor,
        links: values.links || [],
      });

      setSaveStatus('success');
      setSaveMessage('Identidade salva');
      toast.success('Identidade do Grêmio salva com sucesso.');
      scheduleSuccessClear();
    } catch (err) {
      const msg = resolveGremioFriendlyError(err, 'Erro ao salvar identidade do Grêmio.');
      setSaveStatus('error');
      setSaveMessage(msg);
      toast.error(msg);
    }
  });

  const handleLogoUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      await uploadLogoMutation.mutateAsync(file);
      toast.success('Logo do Grêmio atualizada com sucesso.');
    } catch (err) {
      toast.error(
        resolveGremioFriendlyError(err, 'Erro ao enviar logo. Use JPEG, PNG ou WEBP até 5 MB.')
      );
    }
  };

  const handleLogoRemove = async () => {
    try {
      await removeLogoMutation.mutateAsync();
      toast.success('Logo removida com sucesso.');
    } catch (err) {
      toast.error(resolveGremioFriendlyError(err, 'Erro ao remover logo.'));
    }
  };

  const handleCoverUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      await uploadCoverMutation.mutateAsync(file);
      toast.success('Capa do Grêmio atualizada com sucesso.');
    } catch (err) {
      toast.error(
        resolveGremioFriendlyError(err, 'Erro ao enviar capa. Use JPEG, PNG ou WEBP até 5 MB.')
      );
    }
  };

  const handleCoverRemove = async () => {
    try {
      await removeCoverMutation.mutateAsync();
      toast.success('Capa removida com sucesso.');
    } catch (err) {
      toast.error(resolveGremioFriendlyError(err, 'Erro ao remover capa.'));
    }
  };

  return (
    <div className="space-y-6">
      {/* Upload de Logo e Capa */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="p-4 rounded-2xl border border-border/80 bg-card/60 flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center overflow-hidden shrink-0">
            {gremio.logoUrl ? (
              <img src={gremio.logoUrl} alt={gremio.nome} className="w-full h-full object-cover" />
            ) : (
              <Award className="w-7 h-7 text-primary" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-xs font-bold text-foreground">Logo do Grêmio</h3>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Recomendado: 512 × 512 px (1:1). JPEG, PNG ou WEBP até 5 MB.
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-2.5">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-[11px] font-bold cursor-pointer transition-colors">
                {uploadLogoMutation.isPending ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <ImagePlus className="w-3 h-3" />
                )}
                <span>{uploadLogoMutation.isPending ? 'Enviando...' : 'Enviar Logo'}</span>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  className="hidden"
                  disabled={uploadLogoMutation.isPending}
                  onChange={(e) => {
                    void handleLogoUpload(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>
              {gremio.logoUrl && (
                <button
                  type="button"
                  onClick={() => void handleLogoRemove()}
                  disabled={removeLogoMutation.isPending}
                  className="p-1.5 rounded-lg border border-border text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer disabled:opacity-50"
                  aria-label="Remover logo"
                >
                  {removeLogoMutation.isPending ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="p-4 rounded-2xl border border-border/80 bg-card/60 flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-muted border border-border flex items-center justify-center overflow-hidden shrink-0">
            {gremio.capaUrl ? (
              <img src={gremio.capaUrl} alt="Capa do Grêmio" className="w-full h-full object-cover" />
            ) : (
              <ImagePlus className="w-6 h-6 text-muted-foreground" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-xs font-bold text-foreground">Capa do Hero (Opcional)</h3>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Recomendado: 1200 × 360 px (horizontal 3:1). Até 5 MB.
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-2.5">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-[11px] font-bold cursor-pointer transition-colors">
                {uploadCoverMutation.isPending ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <ImagePlus className="w-3 h-3" />
                )}
                <span>{uploadCoverMutation.isPending ? 'Enviando...' : 'Enviar Capa'}</span>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  className="hidden"
                  disabled={uploadCoverMutation.isPending}
                  onChange={(e) => {
                    void handleCoverUpload(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>
              {gremio.capaUrl && (
                <button
                  type="button"
                  onClick={() => void handleCoverRemove()}
                  disabled={removeCoverMutation.isPending}
                  className="p-1.5 rounded-lg border border-border text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer disabled:opacity-50"
                  aria-label="Remover capa"
                >
                  {removeCoverMutation.isPending ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Formulário de Identidade + Paleta */}
      <form onSubmit={handleSave} className="space-y-5">
        <div>
          <label className="flex items-center gap-1.5 text-xs font-bold text-foreground mb-2">
            <Palette className="w-3.5 h-3.5 text-primary" />
            <span>Paleta de Identidade da Chapa</span>
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {Object.values(GREMIO_THEMES).map((t) => {
              const isSelected = selectedThemeColor === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => form.setValue('temaCor', t.id, { shouldDirty: true })}
                  className={`px-3 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 transition-colors duration-200 cursor-pointer ${
                    isSelected
                      ? `${t.borderClass} ${t.softBgClass} text-foreground`
                      : 'border-border/80 bg-card/50 text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span className={`w-3.5 h-3.5 rounded-full ${t.swatchClass}`} />
                    <span>{t.label}</span>
                  </span>
                  {isSelected && <Check className={`w-3.5 h-3.5 ${t.accentTextClass}`} />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-foreground mb-1.5">
              Nome da Entidade
            </label>
            <input
              {...form.register('nome')}
              placeholder="Ex: Grêmio Estudantil"
              className="w-full px-3.5 py-2.5 rounded-xl bg-background/80 border border-border text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
            {form.formState.errors.nome && (
              <p className="text-xs text-destructive mt-1">{form.formState.errors.nome.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-foreground mb-1.5">
              Nome da Chapa / Gestão
            </label>
            <input
              {...form.register('nomeChapa')}
              placeholder="Ex: Chapa Renova 2026"
              className="w-full px-3.5 py-2.5 rounded-xl bg-background/80 border border-border text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-bold text-foreground">
              Apresentação / Missão
            </label>
            <span
              className={`text-[11px] font-semibold ${
                bioValue.length > MAX_BIO_CHARS ? 'text-destructive' : 'text-muted-foreground'
              }`}
            >
              {bioValue.length}/{MAX_BIO_CHARS}
            </span>
          </div>
          <textarea
            {...form.register('bio')}
            rows={3}
            maxLength={MAX_BIO_CHARS}
            placeholder="Conte aos estudantes o que o Grêmio está construindo neste ano..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-background/80 border border-border text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none"
          />
          {form.formState.errors.bio && (
            <p className="text-xs text-destructive mt-1">{form.formState.errors.bio.message}</p>
          )}
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-foreground">Links Oficiais (máx. 2)</label>
            {linkFields.length < 2 && (
              <button
                type="button"
                onClick={() => appendLink({ titulo: '', url: '' })}
                className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Adicionar link</span>
              </button>
            )}
          </div>

          {linkFields.map((field, index) => (
            <div
              key={field.id}
              className="grid grid-cols-1 sm:grid-cols-[1fr_1.4fr_auto] gap-2 items-start"
            >
              <div>
                <input
                  {...form.register(`links.${index}.titulo`)}
                  placeholder="Ex: Instagram Oficial"
                  className="w-full px-3 py-2 rounded-xl bg-background/80 border border-border text-xs text-foreground"
                />
                {form.formState.errors.links?.[index]?.titulo && (
                  <p className="text-[11px] text-destructive mt-1">
                    {form.formState.errors.links[index]?.titulo?.message}
                  </p>
                )}
              </div>
              <div>
                <input
                  {...form.register(`links.${index}.url`)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 rounded-xl bg-background/80 border border-border text-xs text-foreground"
                />
                {form.formState.errors.links?.[index]?.url && (
                  <p className="text-[11px] text-destructive mt-1">
                    {form.formState.errors.links[index]?.url?.message}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => removeLink(index)}
                className="p-2 rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                aria-label="Remover link"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>

        <SaveActionFooter
          isDirty={isDirty}
          isSaving={updateProfileMutation.isPending}
          status={saveStatus}
          feedbackMessage={saveMessage}
          submitLabel="Salvar Identidade"
          savingLabel="Salvando identidade..."
        />
      </form>
    </div>
  );
}
