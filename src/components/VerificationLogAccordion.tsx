import { useState } from 'react';
import {
  AlertCircle,
  Brain,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import type { VerificationLogEntry } from '../lib/pipeline';

interface VerificationLogAccordionProps {
  entries: VerificationLogEntry[];
  isRunning?: boolean;
  isDark?: boolean;
}

export function VerificationLogAccordion({
  entries,
  isRunning = false,
  isDark = false,
}: VerificationLogAccordionProps) {
  const [isOpen, setIsOpen] = useState(false);

  if (entries.length === 0) return null;

  const totalErrorsCaught = entries.reduce(
    (sum, entry) => sum + entry.review.errori_trovati.length,
    0,
  );
  const correctionsPerformed = entries.filter((e) => e.correctedInNextStep).length;

  return (
    <section
      aria-label="Log di Verifica"
      className={`rounded-2xl overflow-hidden border transition-colors duration-500 ${
        isDark
          ? 'bg-white/[0.05] border-white/15 text-white'
          : 'bg-white/75 border-[#14324D]/15 text-[#14324D]'
      }`}
      data-testid="verification-log-accordion"
    >
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls="verification-log-panel"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`w-full flex items-center justify-between gap-4 px-4 sm:px-5 py-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-current ${
          isDark ? 'hover:bg-white/[0.06]' : 'hover:bg-white/90'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Brain
            className={`w-4 h-4 shrink-0 ${
              isRunning
                ? isDark
                  ? 'text-sky-300'
                  : 'text-[#14324D]'
                : isDark
                  ? 'text-white/70'
                  : 'text-[#14324D]/70'
            }`}
            aria-hidden="true"
          />
          <div className="min-w-0 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span
              className={`text-xs font-semibold ${
                isDark ? 'text-white' : 'text-[#14324D]'
              }`}
            >
              Log di Verifica
            </span>
            <span
              className={`text-xs tabular-nums ${
                isDark ? 'text-white/65' : 'text-[#14324D]/65'
              }`}
            >
              {entries.length} {entries.length === 1 ? 'controllo eseguito' : 'controlli eseguiti'}
              <span aria-hidden="true"> · </span>
              {totalErrorsCaught === 0
                ? 'Nessun errore rilevato'
                : `${totalErrorsCaught} ${totalErrorsCaught === 1 ? 'errore individuato' : 'errori individuati'}`}
              {correctionsPerformed > 0 && (
                <>
                  <span aria-hidden="true"> · </span>
                  {correctionsPerformed}{' '}
                  {correctionsPerformed === 1 ? 'autocorrezione applicata' : 'autocorrezioni applicate'}
                </>
              )}
              {isRunning && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="font-medium">Analisi in corso</span>
                </>
              )}
            </span>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1 text-xs shrink-0 ${
            isDark ? 'text-white/70' : 'text-[#14324D]/70'
          }`}
        >
          <span className="hidden sm:inline">{isOpen ? 'Nascondi' : 'Mostra'}</span>
          {isOpen ? (
            <ChevronDown className="w-4 h-4" aria-hidden="true" />
          ) : (
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          )}
        </span>
      </button>

      {isOpen && (
        <div
          id="verification-log-panel"
          className={`border-t divide-y ${
            isDark
              ? 'border-white/12 divide-white/10 bg-black/20'
              : 'border-[#14324D]/12 divide-[#14324D]/10 bg-[#F6F9FC]/75'
          }`}
        >
          {entries.map((entry) => {
            const { approvato, errori_trovati, suggerimenti_correzione } = entry.review;
            const formattedTime = new Date(entry.timestamp).toLocaleTimeString('it-IT', {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            });

            return (
              <div
                key={`${entry.attempt}-${entry.timestamp}`}
                className="px-4 sm:px-5 py-3.5 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div
                    className={`flex items-center gap-2 text-xs ${
                      isDark ? 'text-white/70' : 'text-[#14324D]/70'
                    }`}
                  >
                    <span
                      className={`font-mono tabular-nums font-medium ${
                        isDark ? 'text-white' : 'text-[#14324D]'
                      }`}
                    >
                      Passaggio {entry.attempt}/{entry.maxAttempts}
                    </span>
                    <span className="opacity-45" aria-hidden="true">
                      ·
                    </span>
                    <span>
                      {entry.stage === 'initial'
                        ? 'Revisione bozza iniziale'
                        : 'Revisione post-autocorrezione'}
                    </span>
                    <span className="opacity-45" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono tabular-nums opacity-75">
                      {formattedTime}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs font-medium">
                    {approvato ? (
                      <>
                        <CheckCircle2
                          className={`w-3.5 h-3.5 ${
                            isDark ? 'text-emerald-300' : 'text-[#15803D]'
                          }`}
                          aria-hidden="true"
                        />
                        <span className={isDark ? 'text-emerald-300' : 'text-[#15803D]'}>
                          Approvato dal Revisore
                        </span>
                      </>
                    ) : (
                      <>
                        <AlertCircle
                          className={`w-3.5 h-3.5 ${
                            isDark ? 'text-amber-300' : 'text-[#B45309]'
                          }`}
                          aria-hidden="true"
                        />
                        <span className={isDark ? 'text-amber-200' : 'text-[#B45309]'}>
                          {entry.correctedInNextStep
                            ? 'Respinto — Autocorrezione avviata'
                            : 'Respinto — Limite tentativi raggiunto'}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {errori_trovati.length > 0 && (
                  <div className="space-y-1">
                    <p
                      className={`text-xs font-medium ${
                        isDark ? 'text-white/85' : 'text-[#14324D]'
                      }`}
                    >
                      Criticità rilevate dall’Agente Revisore:
                    </p>
                    <ul
                      className={`space-y-1 text-xs list-disc pl-4 ${
                        isDark ? 'text-white/75' : 'text-[#14324D]/80'
                      }`}
                    >
                      {errori_trovati.map((err, idx) => (
                        <li key={idx} className="leading-relaxed">
                          {err}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {suggerimenti_correzione && (
                  <p
                    className={`text-xs rounded-lg px-3 py-2 leading-relaxed border ${
                      isDark
                        ? 'text-white/80 bg-white/[0.05] border-white/10'
                        : 'text-[#14324D]/80 bg-white border-[#14324D]/12'
                    }`}
                  >
                    <span
                      className={`font-semibold ${
                        isDark ? 'text-white' : 'text-[#14324D]'
                      }`}
                    >
                      {approvato ? 'Nota di verifica: ' : 'Direttiva di correzione: '}
                    </span>
                    {suggerimenti_correzione}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
