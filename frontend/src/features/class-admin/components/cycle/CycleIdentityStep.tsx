import { AnoTurma, TurnoTurma } from '@shared/types';
import {
  ANOS_DISPONIVEIS,
  CURSOS_DISPONIVEIS,
  TURNOS_DISPONIVEIS,
  buildOfficialClassName,
} from '@/constants/classOptions';

export interface CycleIdentityValues {
  ano: AnoTurma;
  curso: string;
  cicloLetivo: string;
  turno: TurnoTurma;
  localSala: string;
}

interface CycleIdentityStepProps {
  values: CycleIdentityValues;
  onChange: (next: CycleIdentityValues) => void;
}

/**
 * Passo 1 do Assistente de Virada: Identidade estruturada do próximo ciclo letivo.
 */
export function CycleIdentityStep({ values, onChange }: CycleIdentityStepProps) {
  const hasCustomCurso =
    Boolean(values.curso.trim()) &&
    !CURSOS_DISPONIVEIS.some((c) => c === values.curso.trim());

  const officialNamePreview = buildOfficialClassName(values.ano, values.curso, values.turno);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
          1. Identidade do Novo Ciclo
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Selecione ano, curso, turno e ciclo letivo. O nome oficial é gerado automaticamente no padrão da escola.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label
            htmlFor="cycle-ano"
            className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300"
          >
            Ano *
          </label>
          <select
            id="cycle-ano"
            value={values.ano}
            onChange={(e) => onChange({ ...values, ano: e.target.value as AnoTurma })}
            className="min-w-0 w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-900 dark:text-white [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:ring-2 focus:ring-primary/40 cursor-pointer"
          >
            {ANOS_DISPONIVEIS.map((ano) => (
              <option key={ano} value={ano}>
                {ano} Ano
              </option>
            ))}
          </select>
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
            {TURNOS_DISPONIVEIS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2 space-y-1.5">
          <label
            htmlFor="cycle-curso"
            className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300"
          >
            Curso *
          </label>
          <select
            id="cycle-curso"
            value={values.curso}
            onChange={(e) => onChange({ ...values, curso: e.target.value })}
            className="min-w-0 w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-900 dark:text-white [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:ring-2 focus:ring-primary/40 cursor-pointer"
          >
            {hasCustomCurso && (
              <option value={values.curso.trim()}>{values.curso.trim()} (atual)</option>
            )}
            {CURSOS_DISPONIVEIS.map((curso) => (
              <option key={curso} value={curso}>
                {curso}
              </option>
            ))}
          </select>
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

      <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-800 space-y-1">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
          Prévia do nome oficial da turma
        </p>
        <p className="text-sm font-extrabold text-slate-900 dark:text-white">
          {officialNamePreview || 'Selecione ano, curso e turno'}
        </p>
      </div>
    </div>
  );
}
