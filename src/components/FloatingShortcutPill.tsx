import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import {
  AlertTriangle,
  ArrowUp,
  CheckCircle2,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import type { PipelineEvent } from '../lib/pipeline';
import {
  classifyAuditOutcome,
  formatPillErrorMessage,
  type QuickAuditAnalysis,
} from '../lib/shortcutPillHelper';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstanceLike;

interface WindowWithSpeech extends Window {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
}

const CRITICAL_SYSTEM_CONTEXT = [
  'Analisi critica rapida anti-allucinazioni e verifica fattuale:',
  '1) Estrai le affermazioni fattuali, i numeri, le date, i nomi e i riferimenti tecnici presenti nella risposta.',
  '2) Individua contraddizioni logiche interne, errori di calcolo, dati sospetti, API/fonti inesistenti o possibili invenzioni (allucinazioni).',
  '3) Segnala in modo puntuale e sintetico ogni criticità trovata oppure conferma l’affidabilità.',
].join(' ');

export function FloatingShortcutPill() {
  const [isOpen, setIsOpen] = useState(false);
  const [draftText, setDraftText] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [statusLabel, setStatusLabel] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<QuickAuditAnalysis | null>(null);
  const [showCorrected, setShowCorrected] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);

  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);

  useEffect(() => {
    const win = window as WindowWithSpeech;
    setSpeechSupported(Boolean(win.SpeechRecognition || win.webkitSpeechRecognition));
  }, []);

  const focusInputSoon = useCallback(() => {
    window.requestAnimationFrame(() => {
      window.setTimeout(() => {
        inputRef.current?.focus();
      }, 20);
    });
  }, []);

  useEffect(() => {
    const handleGlobalKeyDown = (event: globalThis.KeyboardEvent) => {
      const isAltSpace =
        event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        (event.code === 'Space' || event.key === ' ');

      if (isAltSpace) {
        event.preventDefault();
        setIsOpen((prev) => {
          const next = !prev;
          if (next) {
            focusInputSoon();
          }
          return next;
        });
        return;
      }

      if (event.key === 'Escape') {
        setIsOpen((prev) => {
          if (prev) {
            event.preventDefault();
            return false;
          }
          return prev;
        });
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => {
      window.removeEventListener('keydown', handleGlobalKeyDown);
    };
  }, [focusInputSoon]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      recognitionRef.current?.stop();
    };
  }, []);

  const stopVoiceDictation = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    setIsListening(false);
  }, []);

  const toggleVoiceDictation = () => {
    if (isListening) {
      stopVoiceDictation();
      return;
    }

    const win = window as WindowWithSpeech;
    const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechCtor) {
      setErrorMessage('Dettatura vocale non supportata da questo browser.');
      return;
    }

    try {
      const recognition = new SpeechCtor();
      recognition.lang = 'it-IT';
      recognition.interimResults = false;
      recognition.continuous = true;

      recognition.onresult = (event) => {
        let spoken = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          if (result.isFinal) {
            spoken += `${result[0]?.transcript ?? ''} `;
          }
        }
        const cleaned = spoken.trim();
        if (cleaned) {
          setDraftText((prev) => (prev ? `${prev.trim()} ${cleaned}` : cleaned));
          setErrorMessage(null);
        }
      };

      recognition.onerror = () => {
        setIsListening(false);
        recognitionRef.current = null;
      };

      recognition.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
      };

      recognitionRef.current = recognition;
      setIsListening(true);
      setErrorMessage(null);
      recognition.start();
    } catch {
      setIsListening(false);
      setErrorMessage('Impossibile avviare il microfono per la dettatura.');
    }
  };

  const handleAbort = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsAnalyzing(false);
    setStatusLabel('Interrotto');
  };

  const handleReset = () => {
    stopVoiceDictation();
    if (isAnalyzing) {
      handleAbort();
    }
    setDraftText('');
    setAnalysis(null);
    setErrorMessage(null);
    setShowCorrected(false);
    setStatusLabel(null);
    focusInputSoon();
  };

  const runQuickAudit = async () => {
    const text = draftText.trim();
    if (!text) {
      setErrorMessage('Inserisci o detta una risposta AI da controllare.');
      focusInputSoon();
      return;
    }
    if (isAnalyzing) return;

    stopVoiceDictation();
    setErrorMessage(null);
    setAnalysis(null);
    setShowCorrected(false);
    setIsAnalyzing(true);
    setStatusLabel('Analisi...');

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch('/api/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'audit_pasted',
          sourceAi: 'other',
          prompt: CRITICAL_SYSTEM_CONTEXT,
          externalResponse: text,
        }),
        signal: controller.signal,
      });

      if (!response.ok || !response.body) {
        let serverError = 'Errore durante l’analisi critica AI.';
        try {
          const json = (await response.json()) as { error?: string };
          if (typeof json?.error === 'string') {
            serverError = json.error;
          }
        } catch {
          // Keep default error message
        }
        throw new Error(serverError);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let completedOutcome: QuickAuditAnalysis | null = null;

      const processEvent = (event: PipelineEvent) => {
        if (event.type === 'status') {
          if (event.phase === 'reviewing') {
            setStatusLabel('Verifica fatti...');
          } else if (event.phase === 'correcting') {
            setStatusLabel('Correzione...');
          }
        } else if (event.type === 'complete') {
          completedOutcome = classifyAuditOutcome(
            event.verificationLog,
            event.approved,
            event.finalAnswer,
          );
          setAnalysis(completedOutcome);
          setStatusLabel(completedOutcome.verdict);
        } else if (event.type === 'error') {
          throw new Error(event.message);
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const chunks = buffer.split('\n\n');
        buffer = chunks.pop() ?? '';

        for (const chunk of chunks) {
          const dataLine = chunk
            .split('\n')
            .find((line) => line.startsWith('data: '));
          if (!dataLine) continue;
          const payload = dataLine.slice(6).trim();
          if (!payload) continue;
          const parsed = JSON.parse(payload) as PipelineEvent;
          processEvent(parsed);
        }
      }

      if (buffer.trim()) {
        const dataLine = buffer
          .split('\n')
          .find((line) => line.startsWith('data: '));
        if (dataLine) {
          const parsed = JSON.parse(dataLine.slice(6).trim()) as PipelineEvent;
          processEvent(parsed);
        }
      }

      if (!completedOutcome) {
        setStatusLabel(null);
      }
    } catch (error) {
      if (controller.signal.aborted) {
        return;
      }
      const rawMessage =
        error instanceof Error
          ? error.message
          : 'Impossibile completare l’analisi anti-allucinazioni.';
      setErrorMessage(formatPillErrorMessage(rawMessage));
      setStatusLabel('Errore');
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setIsAnalyzing(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runQuickAudit();
  };

  const handleTextareaKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void runQuickAudit();
    }
  };

  const renderVerdictIcon = (verdict: QuickAuditAnalysis['verdict'], sizeClass = 'w-3.5 h-3.5') => {
    if (verdict === 'Affidabile') {
      return <CheckCircle2 className={`${sizeClass} text-emerald-400 shrink-0`} aria-hidden="true" />;
    }
    if (verdict === 'Dubbio') {
      return <AlertTriangle className={`${sizeClass} text-amber-400 shrink-0`} aria-hidden="true" />;
    }
    return <ShieldAlert className={`${sizeClass} text-rose-400 shrink-0`} aria-hidden="true" />;
  };

  const statusTone = isAnalyzing
    ? 'text-sky-300'
    : analysis?.verdict === 'Affidabile'
      ? 'text-emerald-300'
      : analysis?.verdict === 'Dubbio'
        ? 'text-amber-300'
        : analysis?.verdict === 'Rischio Allucinazione'
          ? 'text-rose-300'
          : 'text-white/55';

  return (
    <div
      data-testid="floating-shortcut-pill"
      className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center pointer-events-none"
    >
      {/* Minimal Floating Quick-Check Box */}
      {isOpen && (
        <section
          role="dialog"
          aria-label="Controllo rapido allucinazioni AI"
          className="pointer-events-auto mb-2.5 w-[min(90vw,27rem)] rounded-2xl bg-[#0B1F36]/92 backdrop-blur-xl text-white border border-white/15 shadow-[0_18px_48px_rgba(5,16,30,0.45)] p-3"
        >
          <form onSubmit={handleSubmit} className="space-y-2">
            <div className="flex items-start gap-2">
              <textarea
                ref={inputRef}
                rows={2}
                value={draftText}
                onChange={(e) => {
                  setDraftText(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                onKeyDown={handleTextareaKeyDown}
                disabled={isAnalyzing}
                aria-label="Testo della risposta AI da analizzare"
                placeholder="Incolla risposta AI da verificare..."
                className="flex-1 resize-none bg-transparent px-1 py-0.5 text-xs sm:text-[13px] leading-relaxed text-white placeholder:text-white/40 focus:outline-none disabled:opacity-60 min-h-[44px] max-h-36"
              />

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Chiudi verifica rapida"
                className="p-1 rounded-full text-white/45 hover:text-white hover:bg-white/10 transition-colors shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            {errorMessage && (
              <p role="alert" className="text-[11px] text-rose-300 px-1 leading-snug">
                {errorMessage}
              </p>
            )}

            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/10">
              <div className="flex items-center gap-1.5 min-w-0">
                {speechSupported && (
                  <button
                    type="button"
                    onClick={toggleVoiceDictation}
                    disabled={isAnalyzing}
                    aria-label={isListening ? 'Interrompi dettatura vocale' : 'Attiva dettatura vocale'}
                    className={`p-1.5 rounded-full transition-colors ${
                      isListening
                        ? 'bg-rose-500/20 text-rose-300'
                        : 'text-white/55 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    {isListening ? (
                      <MicOff className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </button>
                )}

                {(draftText || analysis) && (
                  <button
                    type="button"
                    onClick={handleReset}
                    aria-label="Pulisci verifica rapida"
                    className="p-1.5 rounded-full text-white/45 hover:text-white hover:bg-white/10 transition-colors"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  </button>
                )}

                <span className={`text-[11px] truncate pl-0.5 ${statusTone}`}>
                  {isListening ? 'Ascolto...' : statusLabel ?? 'Esc'}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {isAnalyzing ? (
                  <button
                    type="button"
                    onClick={handleAbort}
                    className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-[11px] text-white/85 transition-colors"
                  >
                    Stop
                  </button>
                ) : (
                  <button
                    type="submit"
                    aria-label="Invia per rilevamento allucinazioni"
                    className="w-7 h-7 rounded-full bg-white text-[#0B1F36] hover:bg-white/90 flex items-center justify-center transition-colors"
                  >
                    <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </form>

          {analysis && (
            <div
              data-testid="shortcut-pill-result"
              className="mt-2.5 pt-2.5 border-t border-white/10 space-y-1.5 max-h-48 overflow-y-auto px-1"
            >
              <div className="flex items-center gap-1.5">
                {renderVerdictIcon(analysis.verdict)}
                <span className="text-[11px] font-medium tracking-[0.04em] text-white">
                  {analysis.verdict}
                </span>
              </div>

              <p className="text-[11px] text-white/75 leading-relaxed">
                {analysis.summary}
              </p>

              {analysis.reasons.length > 0 && (
                <ul className="space-y-0.5 text-[11px] text-white/70 list-disc pl-3.5">
                  {analysis.reasons.slice(0, 3).map((reason, idx) => (
                    <li key={idx} className="leading-snug">
                      {reason}
                    </li>
                  ))}
                </ul>
              )}

              {analysis.correctedText && (
                <div className="pt-0.5">
                  <button
                    type="button"
                    onClick={() => setShowCorrected((prev) => !prev)}
                    className="text-[11px] text-sky-300 hover:underline"
                  >
                    {showCorrected ? 'Nascondi correzione' : 'Versione corretta'}
                  </button>
                  {showCorrected && (
                    <p className="mt-1.5 p-2 rounded-lg bg-white/[0.06] text-[11px] text-white/85 whitespace-pre-wrap leading-relaxed">
                      {analysis.correctedText}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Ultra-Minimal Floating Trigger Pill */}
      <button
        type="button"
        onClick={() => {
          setIsOpen((prev) => {
            const next = !prev;
            if (next) focusInputSoon();
            return next;
          });
        }}
        aria-expanded={isOpen}
        aria-label="Apri controllo rapido allucinazioni AI (Alt + Space)"
        className="pointer-events-auto inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#0B1F36]/75 hover:bg-[#0B1F36]/92 backdrop-blur-md text-white/90 border border-white/15 shadow-[0_6px_20px_rgba(7,20,37,0.22)] transition-all duration-200 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300"
      >
        {isAnalyzing ? (
          <Loader2 className="w-3 h-3 text-sky-300 animate-spin shrink-0" aria-hidden="true" />
        ) : analysis ? (
          renderVerdictIcon(analysis.verdict, 'w-3 h-3')
        ) : (
          <Sparkles className="w-3 h-3 text-sky-300/90 shrink-0" aria-hidden="true" />
        )}

        <kbd className="font-mono text-[10px] tracking-[0.1em] text-white/80">
          Alt+Space
        </kbd>

        {statusLabel && (
          <span className={`text-[10px] ${statusTone}`}>
            · {statusLabel}
          </span>
        )}
      </button>
    </div>
  );
}
