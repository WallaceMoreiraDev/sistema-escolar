import { useEffect, useRef, useState } from 'react';
import { CircleDollarSign } from 'lucide-react';
import { toast } from 'sonner';
import { useFunding, useUpdateFunding } from '../hooks/useFunding';
import { SaveActionFooter, SaveFeedbackStatus } from '@/components/ui/SaveActionFooter';
import { ApiError } from '@/utils/apiError';
import { getErrorMessage } from '@/utils/errorMessages';

export function FundingSection() {
  const { data: funding, isLoading } = useFunding();
  const updateMutation = useUpdateFunding();

  // Mantém controle da digitação do usuário sem necessitar de useEffect para sincronizar
  const [rawInput, setRawInput] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveFeedbackStatus>('idle');
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const successTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (successTimerRef.current) {
        window.clearTimeout(successTimerRef.current);
      }
    };
  }, []);

  const baselineValue =
    funding?.metaArrecadadaMes !== undefined ? funding.metaArrecadadaMes.toString() : '';

  const displayValue = rawInput !== null ? rawInput : baselineValue;
  const isDirty = rawInput !== null && rawInput !== baselineValue;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (successTimerRef.current) {
      window.clearTimeout(successTimerRef.current);
    }
    setSaveStatus('idle');
    setFeedbackMessage(null);

    const val = parseFloat(displayValue);
    if (isNaN(val)) {
      const msg = 'Informe um valor numérico válido.';
      setSaveStatus('error');
      setFeedbackMessage(msg);
      toast.error(msg);
      return;
    }

    if (val < 0) {
      const msg = 'O valor arrecadado não pode ser negativo.';
      setSaveStatus('error');
      setFeedbackMessage(msg);
      toast.error(msg);
      return;
    }

    if (val > 100000) {
      const msg = 'O valor arrecadado excede o limite permitido (R$ 100.000,00).';
      setSaveStatus('error');
      setFeedbackMessage(msg);
      toast.error(msg);
      return;
    }

    updateMutation.mutate(
      { metaArrecadadaMes: val },
      {
        onSuccess: () => {
          setRawInput(null);
          setSaveStatus('success');
          setFeedbackMessage('Valor salvo com sucesso.');
          toast.success('Meta de financiamento atualizada com sucesso!');
          successTimerRef.current = window.setTimeout(() => {
            setSaveStatus('idle');
            setFeedbackMessage(null);
          }, 4000);
        },
        onError: (err: unknown) => {
          const msg =
            err instanceof ApiError
              ? getErrorMessage(err.code, err.message)
              : 'Ocorreu um erro ao atualizar a meta de financiamento.';
          setSaveStatus('error');
          setFeedbackMessage(msg);
          toast.error(msg);
        },
      }
    );
  };

  return (
    <section className="glass-card p-6 md:p-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
            <CircleDollarSign className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
              Gestão de Financiamento
            </h2>
          </div>
        </div>
      </div>

      <p className="text-sm text-slate-500 dark:text-slate-400 mb-6 -mt-2">
        Atualização em tempo real da meta do domínio oficial da plataforma.
      </p>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="w-full space-y-2">
          <label
            htmlFor="funding-meta-input"
            className="text-sm font-bold text-slate-700 dark:text-slate-300"
          >
            Valor Arrecadado para o Domínio (R$)
          </label>
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-slate-400">
              R$
            </span>
            <input
              id="funding-meta-input"
              type="number"
              step="0.01"
              min="0"
              max="100000"
              required
              disabled={isLoading || updateMutation.isPending}
              value={displayValue}
              onChange={(e) => {
                if (saveStatus !== 'idle') {
                  setSaveStatus('idle');
                  setFeedbackMessage(null);
                }
                setRawInput(e.target.value);
              }}
              placeholder="0.00"
              className="w-full bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-xl pl-12 pr-4 py-3 text-lg font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all disabled:opacity-50"
            />
          </div>
        </div>

        <SaveActionFooter
          isDirty={isDirty}
          isSaving={updateMutation.isPending}
          status={saveStatus}
          feedbackMessage={feedbackMessage}
          submitLabel="Salvar Valor"
          savingLabel="Salvando..."
          sticky={false}
        />
      </form>
    </section>
  );
}
