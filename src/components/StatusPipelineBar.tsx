import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type { PipelinePhase } from '../lib/pipeline';

interface StatusPipelineBarProps {
  phase: PipelinePhase;
  statusMessage: string;
  attempt: number;
  maxAttempts: number;
  approved: boolean | null;
  onAbort?: () => void;
  isDark?: boolean;
}

const STEPS = [
  { id: 'drafting', index: '01', label: 'Pianificazione e Bozza' },
  { id: 'reviewing', index: '02', label: 'Verifica Critica' },
  { id: 'correcting', index: '03', label: 'Autocorrezione' },
] as const;

export function StatusPipelineBar({
  phase,
  statusMessage,
  attempt,
  maxAttempts,
  approved,
  onAbort,
  isDark = false,
}: StatusPipelineBarProps) {
  if (phase === 'idle') return null;

  const isRunning = phase === 'drafting' || phase === 'reviewing' || phase === 'correcting';
  const isValidatedSuccess = phase === 'validated' && approved === true;
  const isValidatedWithReserve = phase === 'validated' && approved === false;
  const isError = phase === 'error';

  const getStepState = (stepId: (typeof STEPS)[number]['id']) => {
    if (isValidatedSuccess) return 'done';
    if (isValidatedWithReserve) {
      return stepId === 'correcting' ? 'warn' : 'done';
    }
    if (isError) return 'idle';

    if (phase === 'drafting') {
      return stepId === 'drafting' ? 'active' : 'pending';
    }
    if (phase === 'reviewing') {
      if (stepId === 'drafting') return 'done';
      if (stepId === 'reviewing') return 'active';
      return attempt > 1 ? 'done' : 'pending';
    }
    if (phase === 'correcting') {
      if (stepId === 'drafting' || stepId === 'reviewing') return 'done';
      return 'active';
    }
    return 'pending';
  };

  return (
    <section
      aria-label="Stato della pipeline di verifica"
      aria-live="polite"
      className={`rounded-2xl px-4 py-3.5 sm:px-5 sm:py-4 border transition-colors duration-500 ${
        isDark
          ? 'bg-white/[0.06] border-white/15 text-white'
          : 'bg-white/90 border-[#14324D]/15 text-[#14324D]'
      }`}
      data-testid="status-pipeline-bar"
      data-phase={phase}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {isRunning && (
            <span
              className={`flex items-center justify-center w-8 h-8 rounded-lg shrink-0 ${
                isDark ? 'bg-sky-400/15 text-sky-300' : 'bg-[#14324D]/10 text-[#14324D]'
              }`}
            >
              {phase === 'correcting' ? (
                <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              )}
            </span>
          )}
          {isValidatedSuccess && (
            <span
              className={`flex items-center justify-center w-8 h-8 rounded-lg shrink-0 ${
                isDark ? 'bg-emerald-400/15 text-emerald-300' : 'bg-emerald-700/10 text-[#15803D]'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            </span>
          )}
          {isValidatedWithReserve && (
            <span
              className={`flex items-center justify-center w-8 h-8 rounded-lg shrink-0 ${
                isDark ? 'bg-amber-400/15 text-amber-300' : 'bg-amber-700/10 text-[#B45309]'
              }`}
            >
              <AlertTriangle className="w-4 h-4" aria-hidden="true" />
            </span>
          )}
          {isError && (
            <span
              className={`flex items-center justify-center w-8 h-8 rounded-lg shrink-0 ${
                isDark ? 'bg-red-400/15 text-red-300' : 'bg-red-700/10 text-[#B91C1C]'
              }`}
            >
              <ShieldAlert className="w-4 h-4" aria-hidden="true" />
            </span>
          )}

          <div className="min-w-0">
            <p
              className={`text-sm font-semibold leading-snug ${
                isDark ? 'text-white' : 'text-[#14324D]'
              }`}
            >
              {statusMessage}
            </p>
            <p
              className={`text-xs mt-0.5 tabular-nums ${
                isDark ? 'text-white/65' : 'text-[#14324D]/65'
              }`}
            >
              {isRunning
                ? `Ciclo autonomo · Tentativo ${attempt} di ${maxAttempts}`
                : isValidatedSuccess
                  ? `Approvato dal revisore · ${attempt} ${attempt === 1 ? 'verifica eseguita' : 'verifiche eseguite'}`
                  : isValidatedWithReserve
                    ? `Limite massimo raggiunto · ${attempt} di ${maxAttempts} tentativi`
                    : 'Pipeline interrotta'}
            </p>
          </div>
        </div>

        {isRunning && onAbort && (
          <button
            type="button"
            onClick={onAbort}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current ${
              isDark
                ? 'text-white bg-white/10 hover:bg-white/20'
                : 'text-[#14324D] bg-[#14324D]/8 hover:bg-[#14324D]/15'
            }`}
          >
            Interrompi
          </button>
        )}
      </div>

      {/* 3-Step Pipeline Progress Rail */}
      <div
        className={`mt-3.5 pt-3 border-t grid grid-cols-1 sm:grid-cols-3 gap-2.5 ${
          isDark ? 'border-white/10' : 'border-[#14324D]/10'
        }`}
      >
        {STEPS.map((step) => {
          const state = getStepState(step.id);
          return (
            <div key={step.id} className="flex items-center gap-2 text-xs">
              <span
                className={`font-mono tabular-nums font-medium ${
                  state === 'active'
                    ? isDark
                      ? 'text-sky-300'
                      : 'text-[#14324D]'
                    : state === 'done'
                      ? isDark
                        ? 'text-emerald-300'
                        : 'text-[#15803D]'
                      : state === 'warn'
                        ? isDark
                          ? 'text-amber-300'
                          : 'text-[#B45309]'
                        : isDark
                          ? 'text-white/35'
                          : 'text-[#14324D]/35'
                }`}
              >
                {step.index}.
              </span>
              <span
                className={`truncate ${
                  state === 'active'
                    ? isDark
                      ? 'font-semibold text-white'
                      : 'font-semibold text-[#14324D]'
                    : state === 'done'
                      ? isDark
                        ? 'font-medium text-white/85'
                        : 'font-medium text-[#14324D]/85'
                      : state === 'warn'
                        ? isDark
                          ? 'font-medium text-amber-200'
                          : 'font-medium text-[#92400E]'
                        : isDark
                          ? 'text-white/40'
                          : 'text-[#14324D]/40'
                }`}
              >
                {step.label}
              </span>
              {state === 'done' && (
                <CheckCircle2
                  className={`w-3.5 h-3.5 shrink-0 ml-auto ${
                    isDark ? 'text-emerald-300' : 'text-[#15803D]'
                  }`}
                  aria-hidden="true"
                />
              )}
              {state === 'active' && (
                <Sparkles
                  className={`w-3.5 h-3.5 shrink-0 ml-auto ${
                    isDark ? 'text-sky-300' : 'text-[#14324D]'
                  }`}
                  aria-hidden="true"
                />
              )}
              {state === 'warn' && (
                <AlertTriangle
                  className={`w-3.5 h-3.5 shrink-0 ml-auto ${
                    isDark ? 'text-amber-300' : 'text-[#B45309]'
                  }`}
                  aria-hidden="true"
                />
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
