import { useEffect, useRef, useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { GremioProfileDTO } from '@shared/types';
import { UpdateGremioProfileInput, updateGremioProfileSchema } from '@shared/schemas/gremioSchema';
import { SaveActionFooter, type SaveFeedbackStatus } from '@/components/ui/SaveActionFooter';
import { useUpdateGremioProfile } from '../../hooks/useGremio';
import { resolveGremioFriendlyError } from '../../utils/gremioErrors';

interface GremioBlocksTabProps {
  gremio: GremioProfileDTO;
  onDirtyChange: (isDirty: boolean) => void;
}

function toBlocksFormValues(gremio: GremioProfileDTO): UpdateGremioProfileInput {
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
 * Sub-aba Blocos do Painel do Grêmio:
 * visibilidade das seções, pilares/propostas (até 3) e canal de ouvidoria/sugestões.
 */
export function GremioBlocksTab({ gremio, onDirtyChange }: GremioBlocksTabProps) {
  const updateProfileMutation = useUpdateGremioProfile();
  const [saveStatus, setSaveStatus] = useState<SaveFeedbackStatus>('idle');
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const successTimerRef = useRef<number | null>(null);

  const form = useForm<UpdateGremioProfileInput>({
    resolver: zodResolver(updateGremioProfileSchema),
    defaultValues: toBlocksFormValues(gremio),
  });

  const {
    fields: pillarFields,
    append: appendPillar,
    remove: removePillar,
  } = useFieldArray({
    control: form.control,
    name: 'pilares',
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

  const mostrarOuvidoria = form.watch('mostrarOuvidoria');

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
        // Preserva valores atuais de Identidade do servidor
        nome: gremio.nome,
        nomeChapa: gremio.nomeChapa || null,
        bio: gremio.bio || null,
        temaCor: gremio.temaCor || 'rubi',
        links: gremio.links || [],
        mostrarPilares: values.mostrarPilares,
        pilares: values.pilares || [],
        mostrarDiretoria: values.mostrarDiretoria,
        mostrarOuvidoria: values.mostrarOuvidoria,
        ouvidoriaTitulo: values.ouvidoriaTitulo?.trim() || null,
        ouvidoriaDescricao: values.ouvidoriaDescricao?.trim() || null,
        ouvidoriaUrl: values.ouvidoriaUrl?.trim() || null,
      });

      form.reset({
        ...toBlocksFormValues(updated),
        mostrarPilares: values.mostrarPilares,
        pilares: values.pilares || [],
        mostrarDiretoria: values.mostrarDiretoria,
        mostrarOuvidoria: values.mostrarOuvidoria,
        ouvidoriaTitulo: values.ouvidoriaTitulo?.trim() || '',
        ouvidoriaDescricao: values.ouvidoriaDescricao?.trim() || '',
        ouvidoriaUrl: values.ouvidoriaUrl?.trim() || '',
      });

      setSaveStatus('success');
      setSaveMessage('Blocos salvos');
      toast.success('Blocos do Grêmio salvos com sucesso.');
      scheduleSuccessClear();
    } catch (err) {
      const msg = resolveGremioFriendlyError(err, 'Erro ao salvar blocos do Grêmio.');
      setSaveStatus('error');
      setSaveMessage(msg);
      toast.error(msg);
    }
  });

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Toggles de Visibilidade */}
      <div className="p-4 rounded-2xl border border-border/80 bg-card/60 space-y-3">
        <h3 className="text-sm font-bold text-foreground">
          Seções Visíveis no Espaço do Grêmio
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <label className="flex items-center gap-2 p-3 rounded-xl border border-border/70 cursor-pointer hover:bg-muted/40 transition-colors">
            <input
              type="checkbox"
              {...form.register('mostrarPilares')}
              className="rounded accent-primary"
            />
            <span className="font-bold text-foreground">Pilares da Gestão</span>
          </label>
          <label className="flex items-center gap-2 p-3 rounded-xl border border-border/70 cursor-pointer hover:bg-muted/40 transition-colors">
            <input
              type="checkbox"
              {...form.register('mostrarDiretoria')}
              className="rounded accent-primary"
            />
            <span className="font-bold text-foreground">Diretoria Atual</span>
          </label>
          <label className="flex items-center gap-2 p-3 rounded-xl border border-border/70 cursor-pointer hover:bg-muted/40 transition-colors">
            <input
              type="checkbox"
              {...form.register('mostrarOuvidoria')}
              className="rounded accent-primary"
            />
            <span className="font-bold text-foreground">Canal de Sugestões</span>
          </label>
        </div>
      </div>

      {/* Editor de Pilares (até 3) */}
      <div className="p-4 rounded-2xl border border-border/80 bg-card/60 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-foreground">
              Pilares &amp; Propostas (máx. 3)
            </h3>
            <p className="text-[11px] text-muted-foreground">
              Destaques em cards logo abaixo do banner do Grêmio.
            </p>
          </div>
          {pillarFields.length < 3 && (
            <button
              type="button"
              onClick={() => appendPillar({ titulo: '', descricao: '' })}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-primary/10 text-primary text-xs font-bold hover:bg-primary/20 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Adicionar Pilar</span>
            </button>
          )}
        </div>

        {pillarFields.length === 0 ? (
          <p className="text-xs text-muted-foreground py-3 text-center">
            Nenhum pilar adicionado ainda.
          </p>
        ) : (
          <div className="space-y-3">
            {pillarFields.map((field, index) => (
              <div
                key={field.id}
                className="p-3 rounded-xl border border-border/70 bg-background/60 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-primary">Pilar 0{index + 1}</span>
                  <button
                    type="button"
                    onClick={() => removePillar(index)}
                    className="text-muted-foreground hover:text-destructive cursor-pointer"
                    aria-label="Remover pilar"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <input
                  {...form.register(`pilares.${index}.titulo`)}
                  placeholder="Ex: Esporte & Interclasse"
                  className="w-full px-3 py-2 rounded-xl bg-background/80 border border-border text-xs font-semibold text-foreground"
                />
                {form.formState.errors.pilares?.[index]?.titulo && (
                  <p className="text-[11px] text-destructive">
                    {form.formState.errors.pilares[index]?.titulo?.message}
                  </p>
                )}
                <textarea
                  {...form.register(`pilares.${index}.descricao`)}
                  rows={2}
                  placeholder="Breve descrição da proposta ou frente de atuação..."
                  className="w-full px-3 py-2 rounded-xl bg-background/80 border border-border text-xs text-foreground resize-none"
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Canal de Sugestões / Ouvidoria */}
      {mostrarOuvidoria && (
        <div className="p-4 rounded-2xl border border-border/80 bg-card/60 space-y-3">
          <h3 className="text-sm font-bold text-foreground">
            Configurar Canal de Sugestões / Ouvidoria
          </h3>
          <input
            {...form.register('ouvidoriaTitulo')}
            placeholder="Título (ex: Envie sua ideia ao Grêmio)"
            className="w-full px-3.5 py-2.5 rounded-xl bg-background/80 border border-border text-xs text-foreground"
          />
          <textarea
            {...form.register('ouvidoriaDescricao')}
            rows={2}
            placeholder="Descrição curta convidando os alunos..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-background/80 border border-border text-xs text-foreground resize-none"
          />
          <div>
            <input
              {...form.register('ouvidoriaUrl')}
              placeholder="https://forms.gle/... ou link do canal"
              className="w-full px-3.5 py-2.5 rounded-xl bg-background/80 border border-border text-xs text-foreground"
            />
            {form.formState.errors.ouvidoriaUrl && (
              <p className="text-[11px] text-destructive mt-1">
                {form.formState.errors.ouvidoriaUrl.message}
              </p>
            )}
          </div>
        </div>
      )}

      <SaveActionFooter
        isDirty={isDirty}
        isSaving={updateProfileMutation.isPending}
        status={saveStatus}
        feedbackMessage={saveMessage}
        submitLabel="Salvar Blocos"
        savingLabel="Salvando blocos..."
      />
    </form>
  );
}
