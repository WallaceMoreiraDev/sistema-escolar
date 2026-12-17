import { TurnoTurma } from '@shared/types';

export interface CycleIdentityValues {
  nomeOficial: string;
  cicloLetivo: string;
  turno: TurnoTurma;
  localSala: string;
}

interface CycleIdentityStepProps {
  values: CycleIdentityValues;
  onChange: (next: CycleIdentityValues) => void;
}

const TURNO_OPTIONS: TurnoTurma[] = ['Manhã', 'Tarde', 'Noite', 'Integral'];

/**
 * Passo 1 do Assistente de Virada: Identidade do próximo ciclo letivo.
 */
export function CycleIdentityStep({ values, onChange }: CycleIdentityStepProps) {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
          1. Identidade do Novo Ciclo
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Atualize o nome da turma (ex.: de 1º Info para 2º Info), o ciclo letivo, turno e sala.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2 space-y-1.5">
          <label
            htmlFor="cycle-nome-oficial"
            className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300"
          >
            Nome oficial da turma *
          </label>
          <input
            id="cycle-nome-oficial"
            type="text"
            minLength={3}
            maxLength={255}
            required
            value={values.nomeOficial}
            onChange={(e) => onChange({ ...values, nomeOficial: e.target.value })}
            placeholder="Ex.: 2º Desenvolvimento de Sistemas"
            className="min-w-0 w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
          <p className="text-[11px] text-slate-400 text-right">
            {values.nomeOficial.length}/255
          </p>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="cycle-ciclo-letivo"
            className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300"
          >
            Ciclo letivo *
          </label>
          <input
            id="cycle-ciclo-letivo"
            type="text"
            minLength={2}
            maxLength={20}
            required
            value={values.cicloLetivo}
            onChange={(e) => onChange({ ...values, cicloLetivo: e.target.value })}
            placeholder="Ex.: 2027 ou 2027.1"
            className="min-w-0 w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="cycle-turno"
            className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300"
          >
            Turno *
          </label>
          <select
            id="cycle-turno"
            value={values.turno}
            onChange={(e) => onChange({ ...values, turno: e.target.value as TurnoTurma })}
            className="min-w-0 w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-900 dark:text-white [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:ring-2 focus:ring-primary/40 cursor-pointer"
          >
            {TURNO_OPTIONS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2 space-y-1.5">
          <label
            htmlFor="cycle-local-sala"
            className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300"
          >
            Sala / Local (opcional)
          </label>
          <input
            id="cycle-local-sala"
            type="text"
            maxLength={255}
            value={values.localSala}
            onChange={(e) => onChange({ ...values, localSala: e.target.value })}
            placeholder="Ex.: Sala 14 - Bloco B"
            className="min-w-0 w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
        </div>
      </div>
    </div>
  );
}
