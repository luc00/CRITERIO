import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import {
  AlertCircle,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Link2,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Unplug,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { ConnectorsModal } from './components/ConnectorsModal';
import { CustomCursor } from './components/CustomCursor';
import { FloatingShortcutPill } from './components/FloatingShortcutPill';
import { MarkdownOutput } from './components/MarkdownOutput';
import { MontfortHeader } from './components/MontfortHeader';
import { NavigationOverlay } from './components/NavigationOverlay';
import { NewsDrawer } from './components/NewsDrawer';
import { PanoramicHero } from './components/PanoramicHero';
import { StatusPipelineBar } from './components/StatusPipelineBar';
import { VerificationLogAccordion } from './components/VerificationLogAccordion';
import {
  SOURCE_AI_LABELS,
  type AuditMode,
  type PipelineEvent,
  type SourceAiId,
} from './lib/pipeline';
import { SECTIONS, type SectionId } from './lib/sections';
import {
  loadSavedSessions,
  saveSessions,
  type ProviderInfo,
  type VerificationSession,
} from './types/session';

function createSessionId() {
  return `sess_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

const PASTE_SOURCES: SourceAiId[] = ['claude', 'chatgpt', 'gemini', 'other'];
const QUERY_SOURCES: Array<Exclude<SourceAiId, 'other'>> = ['claude', 'chatgpt', 'gemini'];

export default function App() {
  const [sessions, setSessions] = useState<VerificationSession[]>(() => loadSavedSessions());
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [mode, setMode] = useState<AuditMode>('audit_pasted');
  const [sourceAi, setSourceAi] = useState<SourceAiId>('chatgpt');
  const [inputPrompt, setInputPrompt] = useState('');
  const [externalResponseInput, setExternalResponseInput] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const [providers, setProviders] = useState<ProviderInfo[]>([
    {
      id: 'claude',
      name: 'Claude',
      vendor: 'Anthropic',
      model: 'claude-3-5-sonnet-latest',
      envVar: 'ANTHROPIC_API_KEY',
      connected: false,
    },
    {
      id: 'chatgpt',
      name: 'ChatGPT',
      vendor: 'OpenAI',
      model: 'gpt-4o-mini',
      envVar: 'OPENAI_API_KEY',
      connected: false,
    },
    {
      id: 'gemini',
      name: 'Gemini',
      vendor: 'Google',
      model: 'gemini-4-hydrogen',
      envVar: 'GEMINI_API_KEY',
      connected: true,
    },
  ]);
  const [isLoadingProviders, setIsLoadingProviders] = useState(false);
  const [isConnectorsOpen, setIsConnectorsOpen] = useState(false);

  // Montfort visual navigation & atmospheric transition state (UI-only)
  const [activeSection, setActiveSection] = useState<SectionId>('verifica');
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isNewsOpen, setIsNewsOpen] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const mainTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const contentSectionRef = useRef<HTMLElement | null>(null);
  const transitionTimerRef = useRef<number | null>(null);

  const fetchProviders = useCallback(async () => {
    setIsLoadingProviders(true);
    try {
      const res = await fetch('/api/providers');
      if (res.ok) {
        const data = (await res.json()) as { providers?: ProviderInfo[] };
        if (Array.isArray(data.providers)) {
          setProviders(data.providers);
        }
      }
    } catch {
      // Keep default status if fetch fails
    } finally {
      setIsLoadingProviders(false);
    }
  }, []);

  useEffect(() => {
    void fetchProviders();
  }, [fetchProviders]);

  useEffect(() => {
    saveSessions(sessions);
  }, [sessions]);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 40);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
      }
    };
  }, []);

  const currentSectionConfig =
    SECTIONS.find((s) => s.id === activeSection) ?? SECTIONS[0];
  const isDark = isTransitioning ? false : currentSectionConfig.theme === 'dark';

  const scrollToContent = useCallback(() => {
    contentSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handleSelectSection = useCallback(
    (id: SectionId, options?: { scrollToContent?: boolean }) => {
      if (id !== activeSection) {
        if (transitionTimerRef.current !== null) {
          window.clearTimeout(transitionTimerRef.current);
        }
        setIsTransitioning(true);
        setActiveSection(id);
        transitionTimerRef.current = window.setTimeout(() => {
          setIsTransitioning(false);
          transitionTimerRef.current = null;
        }, 550);
      }

      if (options?.scrollToContent) {
        window.setTimeout(() => {
          contentSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 80);
      }
    },
    [activeSection],
  );

  const activeSession = sessions.find((s) => s.id === activeSessionId) ?? null;
  const isRunning =
    activeSession !== null &&
    (activeSession.phase === 'drafting' ||
      activeSession.phase === 'reviewing' ||
      activeSession.phase === 'correcting');

  const selectedProviderInfo =
    sourceAi === 'other'
      ? undefined
      : providers.find((p) => p.id === sourceAi);
  const isSelectedQueryProviderUnavailable =
    mode === 'query_and_audit' &&
    (sourceAi === 'other' || (selectedProviderInfo ? !selectedProviderInfo.connected : false));

  const updateSession = (
    sessionId: string,
    updater: (prev: VerificationSession) => VerificationSession,
  ) => {
    setSessions((prevList) =>
      prevList.map((item) => (item.id === sessionId ? updater(item) : item)),
    );
  };

  const handleAbort = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    if (activeSessionId) {
      updateSession(activeSessionId, (prev) => ({
        ...prev,
        phase: 'error',
        statusMessage: 'Audit interrotto',
        errorMessage: 'Hai interrotto il controllo qualità prima del completamento.',
      }));
    }
  };

  const startVerification = async () => {
    const trimmedPrompt = inputPrompt.trim();
    const trimmedExternal = externalResponseInput.trim();
    const sourceLabel = SOURCE_AI_LABELS[sourceAi];

    if (mode === 'audit_pasted' && !trimmedExternal) {
      setValidationError(
        `Incolla la risposta generata da ${sourceLabel} per avviare il controllo errori.`,
      );
      mainTextareaRef.current?.focus();
      return;
    }

    if (mode === 'query_and_audit' && !trimmedPrompt) {
      setValidationError(
        `Scrivi la richiesta da inviare a ${sourceLabel} prima di avviare.`,
      );
      mainTextareaRef.current?.focus();
      return;
    }

    if (mode === 'query_and_audit' && isSelectedQueryProviderUnavailable) {
      setValidationError(
        `${sourceLabel} non è ancora collegato lato server. Apri "Connettori AI" o usa "Controlla risposta AI" per incollare il testo.`,
      );
      return;
    }

    if (isRunning) {
      return;
    }

    setValidationError(null);
    setInputPrompt('');
    setExternalResponseInput('');

    const sessionId = createSessionId();
    const initialStatus =
      mode === 'audit_pasted'
        ? `Step 1: Acquisizione risposta di ${sourceLabel}...`
        : sourceAi === 'gemini'
          ? 'Step 1: Generazione bozza...'
          : `Step 1: Interrogazione ${sourceLabel} e acquisizione bozza...`;

    const newSession: VerificationSession = {
      id: sessionId,
      mode,
      sourceAi,
      prompt: trimmedPrompt,
      externalResponse: mode === 'audit_pasted' ? trimmedExternal : undefined,
      createdAt: new Date().toISOString(),
      phase: 'drafting',
      statusMessage: initialStatus,
      attempt: 1,
      maxAttempts: 3,
      finalAnswer: '',
      approved: null,
      verificationLog: [],
    };

    setSessions((prev) => [newSession, ...prev]);
    setActiveSessionId(sessionId);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const response = await fetch('/api/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          sourceAi,
          prompt: trimmedPrompt,
          externalResponse: mode === 'audit_pasted' ? trimmedExternal : undefined,
        }),
        signal: controller.signal,
      });

      if (!response.ok || !response.body) {
        let errorText = 'Errore durante la comunicazione con il server di verifica.';
        try {
          const errJson = await response.json();
          if (typeof errJson?.error === 'string') {
            errorText = errJson.error;
          }
        } catch {
          // Keep default error message
        }
        throw new Error(errorText);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      const processEvent = (event: PipelineEvent) => {
        if (event.type === 'status') {
          updateSession(sessionId, (prev) => ({
            ...prev,
            phase: event.phase,
            attempt: event.attempt,
            maxAttempts: event.maxAttempts,
            statusMessage: event.message,
            latestReview: event.latestReview ?? prev.latestReview,
          }));
        } else if (event.type === 'log_entry') {
          updateSession(sessionId, (prev) => ({
            ...prev,
            verificationLog: [...prev.verificationLog, event.entry],
          }));
        } else if (event.type === 'complete') {
          updateSession(sessionId, (prev) => ({
            ...prev,
            phase: 'validated',
            attempt: event.attemptsUsed,
            maxAttempts: event.maxAttempts,
            statusMessage: event.message,
            finalAnswer: event.finalAnswer,
            approved: event.approved,
            verificationLog: event.verificationLog,
          }));
        } else if (event.type === 'error') {
          updateSession(sessionId, (prev) => ({
            ...prev,
            phase: 'error',
            statusMessage: 'Errore nella pipeline di verifica',
            errorMessage: event.message,
          }));
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split('\n\n');
        buffer = lines.pop() ?? '';

        for (const chunk of lines) {
          const dataLine = chunk
            .split('\n')
            .find((line) => line.startsWith('data: '));
          if (!dataLine) continue;
          const jsonStr = dataLine.slice(6).trim();
          if (!jsonStr) continue;
          try {
            const parsed = JSON.parse(jsonStr) as PipelineEvent;
            processEvent(parsed);
          } catch {
            // Ignore malformed SSE chunk
          }
        }
      }

      if (buffer.trim()) {
        const dataLine = buffer
          .split('\n')
          .find((line) => line.startsWith('data: '));
        if (dataLine) {
          try {
            const parsed = JSON.parse(dataLine.slice(6).trim()) as PipelineEvent;
            processEvent(parsed);
          } catch {
            // Ignore trailing incomplete chunk
          }
        }
      }
    } catch (error) {
      if (controller.signal.aborted) {
        return;
      }
      const message =
        error instanceof Error
          ? error.message
          : 'Si è verificato un errore imprevisto durante la verifica.';
      updateSession(sessionId, (prev) => ({
        ...prev,
        phase: 'error',
        statusMessage: 'Errore nella pipeline di verifica',
        errorMessage: message,
      }));
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
    }
  };

  const retrySession = async (session: VerificationSession) => {
    if (isRunning) return;
    setMode(session.mode);
    setSourceAi(session.sourceAi);
    setInputPrompt(session.prompt);
    setExternalResponseInput(session.externalResponse ?? '');
    setActiveSessionId(null);
    handleSelectSection('verifica', { scrollToContent: true });
    setTimeout(() => mainTextareaRef.current?.focus(), 140);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void startVerification();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void startVerification();
    }
  };

  const handleSwitchMode = (nextMode: AuditMode) => {
    setMode(nextMode);
    setValidationError(null);
    if (nextMode === 'query_and_audit') {
      if (sourceAi === 'other') {
        const connectedProvider = providers.find((p) => p.connected);
        setSourceAi(connectedProvider?.id ?? 'gemini');
      }
    }
  };

  const handleNewSession = () => {
    if (isRunning) {
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
    }
    setActiveSessionId(null);
    setValidationError(null);
    handleSelectSection('verifica', { scrollToContent: true });
    setTimeout(() => mainTextareaRef.current?.focus(), 140);
  };

  const handleDeleteSession = (id: string) => {
    setSessions((prev) => prev.filter((item) => item.id !== id));
    if (activeSessionId === id) {
      setActiveSessionId(null);
    }
  };

  const totalErrorsCaughtAcrossArchive = sessions.reduce(
    (sum, s) =>
      sum +
      s.verificationLog.reduce(
        (inner, entry) => inner + entry.review.errori_trovati.length,
        0,
      ),
    0,
  );
  const connectedCount = providers.filter((p) => p.connected).length;

  const auditComposer = (
    <form onSubmit={handleSubmit} className="space-y-2.5">
      <div className="bg-white/95 border border-[#14324D]/15 focus-within:border-[#14324D] rounded-2xl shadow-[0_14px_45px_rgba(20,50,77,0.08)] p-4 sm:p-5 transition-colors space-y-3.5 text-[#14324D]">
        {/* Top Row: Mode Tabs + AI Selector */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-[#14324D]/10">
          <div
            role="tablist"
            aria-label="Modalità di verifica"
            className="inline-flex items-center gap-1 p-1 bg-[#EBF1F6] rounded-xl"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'audit_pasted'}
              onClick={() => handleSwitchMode('audit_pasted')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                mode === 'audit_pasted'
                  ? 'bg-white text-[#14324D] shadow-xs'
                  : 'text-[#14324D]/65 hover:text-[#14324D]'
              }`}
            >
              Controlla risposta AI
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'query_and_audit'}
              onClick={() => handleSwitchMode('query_and_audit')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                mode === 'query_and_audit'
                  ? 'bg-white text-[#14324D] shadow-xs'
                  : 'text-[#14324D]/65 hover:text-[#14324D]'
              }`}
            >
              Interroga AI collegata
            </button>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] uppercase tracking-[0.14em] text-[#14324D]/55 hidden sm:inline mr-1">
              Modello:
            </span>
            {(mode === 'audit_pasted' ? PASTE_SOURCES : QUERY_SOURCES).map((id) => {
              const info = providers.find((p) => p.id === id);
              const isSelected = sourceAi === id;
              const isConnected = info?.connected ?? false;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setSourceAi(id);
                    setValidationError(null);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-[#14324D] border-[#14324D] text-white'
                      : 'bg-white border-[#14324D]/18 text-[#14324D]/75 hover:text-[#14324D] hover:border-[#14324D]/45'
                  }`}
                >
                  {SOURCE_AI_LABELS[id]}
                  {mode === 'query_and_audit' && !isConnected ? ' (off)' : ''}
                </button>
              );
            })}
          </div>
        </div>

        {/* Mode-specific inputs */}
        {mode === 'audit_pasted' ? (
          <div className="space-y-2.5">
            <div>
              <label htmlFor="original-question-input" className="sr-only">
                Domanda originale posta all’AI (opzionale)
              </label>
              <input
                id="original-question-input"
                type="text"
                value={inputPrompt}
                onChange={(e) => setInputPrompt(e.target.value)}
                disabled={isRunning}
                placeholder="Domanda originale posta all’AI (opzionale, utile per verificare i vincoli)..."
                className="w-full bg-[#F5F8FB] border border-[#14324D]/12 focus:border-[#14324D] rounded-xl px-3.5 py-2 text-xs text-[#14324D] placeholder:text-[#14324D]/45 focus:outline-none disabled:opacity-60"
              />
            </div>

            <div>
              <label htmlFor="external-response-input" className="sr-only">
                Risposta dell’AI da controllare
              </label>
              <textarea
                ref={mainTextareaRef}
                id="external-response-input"
                rows={activeSession ? 3 : 4}
                value={externalResponseInput}
                onChange={(e) => {
                  setExternalResponseInput(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                onKeyDown={handleKeyDown}
                disabled={isRunning}
                placeholder={`Incolla qui la risposta generata da ${SOURCE_AI_LABELS[sourceAi]} per individuare e correggere eventuali errori...`}
                className="w-full resize-none bg-transparent px-1 py-1 text-sm sm:text-[15px] leading-relaxed text-[#14324D] placeholder:text-[#14324D]/45 focus:outline-none disabled:opacity-60 min-h-[84px] max-h-56"
              />
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            {isSelectedQueryProviderUnavailable && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-[#F5F8FB] border border-[#14324D]/15 rounded-xl text-xs text-[#14324D]/80">
                <span>
                  {SOURCE_AI_LABELS[sourceAi]} non è ancora collegato lato server ({selectedProviderInfo?.envVar}).
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsConnectorsOpen(true)}
                    className="font-semibold text-[#14324D] hover:underline whitespace-nowrap"
                  >
                    Stato connettori
                  </button>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => handleSwitchMode('audit_pasted')}
                    className="font-semibold text-[#14324D] hover:underline whitespace-nowrap"
                  >
                    Incolla risposta invece
                  </button>
                </div>
              </div>
            )}

            <div>
              <label htmlFor="query-prompt-input" className="sr-only">
                Richiesta per il modello collegato
              </label>
              <textarea
                ref={mainTextareaRef}
                id="query-prompt-input"
                rows={activeSession ? 3 : 4}
                value={inputPrompt}
                onChange={(e) => {
                  setInputPrompt(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                onKeyDown={handleKeyDown}
                disabled={isRunning}
                placeholder={`Scrivi la domanda da inviare a ${SOURCE_AI_LABELS[sourceAi]} (verrà poi verificata e corretta automaticamente)...`}
                className="w-full resize-none bg-transparent px-1 py-1 text-sm sm:text-[15px] leading-relaxed text-[#14324D] placeholder:text-[#14324D]/45 focus:outline-none disabled:opacity-60 min-h-[84px] max-h-56"
              />
            </div>
          </div>
        )}

        {/* Bottom Action Bar */}
        <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-[#14324D]/10">
          <button
            type="button"
            onClick={() => setIsConnectorsOpen(true)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#14324D]/70 hover:text-[#14324D] transition-colors whitespace-nowrap"
          >
            <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="tabular-nums">
              Connettori AI ({connectedCount}/{providers.length})
            </span>
          </button>

          <button
            type="submit"
            disabled={isRunning}
            aria-label="Avvia verifica errori"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[42px] text-xs font-medium uppercase tracking-[0.16em] text-white bg-[#14324D] hover:bg-[#0D2338] disabled:bg-[#14324D]/25 disabled:text-[#14324D]/50 rounded-full transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14324D]"
          >
            <span>
              {isRunning
                ? 'Audit in corso...'
                : mode === 'audit_pasted'
                  ? 'Verifica errori'
                  : 'Interroga e verifica'}
            </span>
            <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {validationError && (
        <p role="alert" className="px-2 text-xs text-[#B91C1C] font-medium">
          {validationError}
        </p>
      )}
    </form>
  );

  const renderActiveSessionResults = (darkSurface: boolean) => {
    if (!activeSession) return null;

    return (
      <div className="space-y-6">
        {/* Audited Input Summary */}
        <section
          aria-label="Contenuto sottoposto ad audit"
          className={`rounded-2xl border px-5 py-4 space-y-2 transition-colors ${
            darkSurface
              ? 'bg-white/[0.05] border-white/15 text-white'
              : 'bg-white/75 border-[#14324D]/15 text-[#14324D]'
          }`}
        >
          <div
            className={`flex items-center justify-between gap-2 text-xs ${
              darkSurface ? 'text-white/70' : 'text-[#14324D]/70'
            }`}
          >
            <span className={`font-semibold ${darkSurface ? 'text-white' : 'text-[#14324D]'}`}>
              {activeSession.mode === 'audit_pasted'
                ? `Risposta di ${SOURCE_AI_LABELS[activeSession.sourceAi]} da verificare`
                : `Richiesta inviata a ${SOURCE_AI_LABELS[activeSession.sourceAi]}`}
            </span>
            <span className="font-mono text-[11px]">
              {activeSession.mode === 'audit_pasted' ? 'Audit testo incollato' : 'Connettore diretto'}
            </span>
          </div>

          {activeSession.prompt && (
            <p
              className={`text-xs whitespace-pre-wrap leading-relaxed ${
                darkSurface ? 'text-white/80' : 'text-[#14324D]/80'
              }`}
            >
              <span className={`font-medium ${darkSurface ? 'text-white' : 'text-[#14324D]'}`}>
                Domanda originale:{' '}
              </span>
              {activeSession.prompt}
            </p>
          )}

          {activeSession.externalResponse && (
            <p
              className={`text-sm whitespace-pre-wrap leading-relaxed line-clamp-6 ${
                darkSurface ? 'text-white/90' : 'text-[#14324D]'
              }`}
            >
              {activeSession.externalResponse}
            </p>
          )}
        </section>

        {/* Real-Time Pipeline Status Bar */}
        <StatusPipelineBar
          phase={activeSession.phase}
          statusMessage={activeSession.statusMessage}
          attempt={activeSession.attempt}
          maxAttempts={activeSession.maxAttempts}
          approved={activeSession.approved}
          onAbort={isRunning ? handleAbort : undefined}
          isDark={darkSurface}
        />

        {/* Pending Skeleton while pipeline validates */}
        {isRunning && (
          <section
            aria-label="Elaborazione risposta in corso"
            className="py-3 space-y-3"
          >
            <p
              className={`text-xs font-medium ${
                darkSurface ? 'text-white/65' : 'text-[#14324D]/65'
              }`}
            >
              La versione validata apparirà qui al termine del controllo qualità
            </p>
            <div className="space-y-2.5 animate-pulse">
              <div
                className={`h-3.5 rounded w-3/4 ${
                  darkSurface ? 'bg-white/15' : 'bg-[#14324D]/12'
                }`}
              />
              <div
                className={`h-3.5 rounded w-full ${
                  darkSurface ? 'bg-white/15' : 'bg-[#14324D]/12'
                }`}
              />
              <div
                className={`h-3.5 rounded w-5/6 ${
                  darkSurface ? 'bg-white/15' : 'bg-[#14324D]/12'
                }`}
              />
              <div
                className={`h-3.5 rounded w-2/3 ${
                  darkSurface ? 'bg-white/10' : 'bg-[#14324D]/8'
                }`}
              />
            </div>
          </section>
        )}

        {/* Error State */}
        {activeSession.phase === 'error' && (
          <section
            role="alert"
            className={`rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
              darkSurface
                ? 'bg-red-950/35 border-red-400/30 text-white'
                : 'bg-white border-red-300 text-[#14324D]'
            }`}
          >
            <div className="flex items-start gap-3">
              <AlertCircle
                className={`w-5 h-5 shrink-0 mt-0.5 ${
                  darkSurface ? 'text-red-300' : 'text-[#B91C1C]'
                }`}
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-semibold">Impossibile completare l’audit</p>
                <p
                  className={`text-xs mt-1 leading-relaxed ${
                    darkSurface ? 'text-white/75' : 'text-[#14324D]/75'
                  }`}
                >
                  {activeSession.errorMessage || 'Errore sconosciuto.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void retrySession(activeSession)}
              className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium uppercase tracking-[0.14em] rounded-full transition-colors whitespace-nowrap shrink-0 ${
                darkSurface
                  ? 'bg-white text-[#0A1D33] hover:bg-white/90'
                  : 'bg-[#14324D] text-white hover:bg-[#0D2338]'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Modifica e riprova</span>
            </button>
          </section>
        )}

        {/* Final Validated Answer */}
        {activeSession.phase === 'validated' && activeSession.finalAnswer && (
          <MarkdownOutput
            content={activeSession.finalAnswer}
            approved={activeSession.approved}
            sourceAi={activeSession.sourceAi}
            isDark={darkSurface}
          />
        )}

        {/* Verification Log Accordion */}
        {activeSession.verificationLog.length > 0 && (
          <VerificationLogAccordion
            entries={activeSession.verificationLog}
            isRunning={isRunning}
            isDark={darkSurface}
          />
        )}
      </div>
    );
  };

  return (
    <div
      className={`min-h-screen transition-colors duration-700 ${
        isDark ? 'bg-[#071425] text-white' : 'bg-[#EBF1F6] text-[#14324D]'
      }`}
    >
      <CustomCursor isDark={isDark} />

      <MontfortHeader
        activeSection={activeSection}
        onSelectSection={(id) => handleSelectSection(id)}
        isDark={isDark}
        isScrolled={isScrolled}
        newsCount={sessions.length}
        onOpenNews={() => setIsNewsOpen(true)}
        onOpenMenu={() => setIsMenuOpen(true)}
      />

      <PanoramicHero
        activeSection={activeSection}
        isTransitioning={isTransitioning}
        isDark={isDark}
        onSelectSection={(id) => handleSelectSection(id)}
        onDiscoverClick={scrollToContent}
      />

      {/* Airy Minimalist Content Area Below Hero */}
      <main
        id="section-content"
        ref={contentSectionRef}
        className={`relative z-10 min-h-[78vh] transition-colors duration-700 border-t ${
          isDark
            ? 'bg-[#071425] text-white border-white/10'
            : 'bg-[#EBF1F6] text-[#14324D] border-[#14324D]/10'
        }`}
      >
        <div className="max-w-5xl mx-auto px-5 sm:px-10 py-16 sm:py-24">
          <AnimatePresence mode="wait">
            {activeSection === 'verifica' && (
              <motion.div
                key="section-verifica"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-12"
              >
                <div className="flex flex-wrap items-end justify-between gap-6 border-b border-[#14324D]/12 pb-8">
                  <div className="max-w-2xl space-y-3">
                    <p className="font-mono text-[11px] uppercase tracking-[0.26em] text-[#14324D]/60">
                      01 · Console di Audit
                    </p>
                    <h1 className="text-2xl sm:text-4xl font-light tracking-[-0.015em] text-[#14324D] leading-tight">
                      Controlla e correggi gli errori nelle risposte di Claude, ChatGPT e Gemini
                    </h1>
                    <p className="text-sm sm:text-base text-[#14324D]/75 leading-relaxed">
                      Incolla una risposta esterna oppure interroga un modello collegato: Criterio esegue un audit autonomo in 3 fasi per rilevare allucinazioni, falle logiche e calcoli errati.
                    </p>
                  </div>

                  {activeSession && (
                    <button
                      type="button"
                      onClick={handleNewSession}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-[#14324D]/25 hover:border-[#14324D] text-xs font-medium uppercase tracking-[0.16em] text-[#14324D] transition-colors whitespace-nowrap shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Nuovo controllo</span>
                    </button>
                  )}
                </div>

                {/* Primary Audit Composer */}
                <div className="max-w-3xl mx-auto w-full">{auditComposer}</div>

                {/* Active Audit Results */}
                {activeSession && (
                  <div className="max-w-3xl mx-auto w-full pt-2">
                    {renderActiveSessionResults(false)}
                  </div>
                )}
              </motion.div>
            )}

            {activeSection === 'revisione' && (
              <motion.div
                key="section-revisione"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-10"
              >
                <div className="flex flex-wrap items-end justify-between gap-6 border-b border-white/12 pb-8">
                  <div className="max-w-2xl space-y-3">
                    <p className="font-mono text-[11px] uppercase tracking-[0.26em] text-white/55">
                      02 · Ispezione Pipeline & Log
                    </p>
                    <h2 className="text-2xl sm:text-4xl font-light tracking-[-0.015em] text-white leading-tight">
                      Verifica Critica e Log di Autocorrezione
                    </h2>
                    <p className="text-sm sm:text-base text-white/70 leading-relaxed">
                      Monitora in tempo reale la barra di avanzamento della pipeline multi-step e ispeziona il Log di Verifica con le criticità rilevate dall’Agente Revisore.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleSelectSection('verifica', { scrollToContent: true })}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white text-[#0A1D33] text-xs font-medium uppercase tracking-[0.16em] hover:bg-white/90 transition-colors whitespace-nowrap"
                    >
                      <span>Vai a Verifica</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectSection('archivio', { scrollToContent: true })}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-white/25 hover:border-white/65 text-xs uppercase tracking-[0.16em] text-white transition-colors whitespace-nowrap"
                    >
                      <span>Archivio ({sessions.length})</span>
                    </button>
                  </div>
                </div>

                {activeSession ? (
                  <div className="max-w-3xl mx-auto w-full">
                    {renderActiveSessionResults(true)}
                  </div>
                ) : (
                  <div className="max-w-3xl mx-auto rounded-2xl border border-white/15 bg-white/[0.04] p-8 sm:p-10 text-center space-y-5">
                    <ShieldCheck
                      className="w-8 h-8 text-white/65 mx-auto"
                      aria-hidden="true"
                    />
                    <div className="space-y-2">
                      <h3 className="text-lg font-light uppercase tracking-[0.18em] text-white">
                        Nessun audit attivo selezionato
                      </h3>
                      <p className="text-sm text-white/65 max-w-md mx-auto leading-relaxed">
                        Avvia un nuovo controllo nella sezione Verifica oppure seleziona un audit precedente dall’Archivio per osservarne il Log di Verifica.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={handleNewSession}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-[#0A1D33] text-xs font-medium uppercase tracking-[0.16em] hover:bg-white/90 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Avvia nuovo audit</span>
                      </button>
                      {sessions.length > 0 && (
                        <button
                          type="button"
                          onClick={() => handleSelectSection('archivio', { scrollToContent: true })}
                          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-white/25 hover:border-white/65 text-xs uppercase tracking-[0.16em] text-white transition-colors"
                        >
                          <span>Scegli dall’Archivio</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </motion.div>
            )}

            {activeSection === 'connettori' && (
              <motion.div
                key="section-connettori"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-10"
              >
                <div className="flex flex-wrap items-end justify-between gap-6 border-b border-[#14324D]/12 pb-8">
                  <div className="max-w-2xl space-y-3">
                    <p className="font-mono text-[11px] uppercase tracking-[0.26em] text-[#14324D]/60">
                      03 · Provider & Modelli Collegati
                    </p>
                    <h2 className="text-2xl sm:text-4xl font-light tracking-[-0.015em] text-[#14324D] leading-tight">
                      Connettori AI per Claude, ChatGPT e Gemini
                    </h2>
                    <p className="text-sm sm:text-base text-[#14324D]/75 leading-relaxed">
                      Verifica quali modelli esterni sono collegati lato server tramite variabili d’ambiente per l’interrogazione diretta, oppure usa la modalità incolla per controllare qualsiasi risposta senza chiavi API.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => void fetchProviders()}
                      disabled={isLoadingProviders}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-[#14324D]/25 hover:border-[#14324D] text-xs font-medium uppercase tracking-[0.16em] text-[#14324D] transition-colors whitespace-nowrap"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${isLoadingProviders ? 'animate-spin' : ''}`}
                        aria-hidden="true"
                      />
                      <span>Aggiorna stato</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsConnectorsOpen(true)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#14324D] text-white hover:bg-[#0D2338] text-xs font-medium uppercase tracking-[0.16em] transition-colors whitespace-nowrap"
                    >
                      <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Dettagli connettori</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {providers.map((provider) => (
                    <article
                      key={provider.id}
                      className="rounded-2xl border border-[#14324D]/15 bg-white/90 p-6 flex flex-col justify-between gap-6"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-[11px] uppercase tracking-[0.2em] text-[#14324D]/55">
                              {provider.vendor}
                            </p>
                            <h3 className="text-xl font-light uppercase tracking-[0.14em] text-[#14324D] mt-1">
                              {provider.name}
                            </h3>
                          </div>

                          <span className="inline-flex items-center gap-1.5 text-xs font-medium shrink-0 pt-1">
                            {provider.connected ? (
                              <>
                                <CheckCircle2
                                  className="w-4 h-4 text-[#15803D]"
                                  aria-hidden="true"
                                />
                                <span className="text-[#15803D]">Collegato</span>
                              </>
                            ) : (
                              <>
                                <Unplug
                                  className="w-4 h-4 text-[#64748B]"
                                  aria-hidden="true"
                                />
                                <span className="text-[#64748B]">Offline</span>
                              </>
                            )}
                          </span>
                        </div>

                        <div className="pt-2 border-t border-[#14324D]/10 space-y-1 text-xs">
                          <p className="font-mono text-[#14324D]/80 truncate">
                            Modello: {provider.model}
                          </p>
                          <p className="font-mono text-[#14324D]/55 truncate">
                            Secret: {provider.envVar}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => {
                            setMode(provider.connected ? 'query_and_audit' : 'audit_pasted');
                            setSourceAi(provider.id);
                            setValidationError(null);
                            handleSelectSection('verifica', { scrollToContent: true });
                            setTimeout(() => mainTextareaRef.current?.focus(), 140);
                          }}
                          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-[#14324D] text-white hover:bg-[#0D2338] text-xs font-medium uppercase tracking-[0.14em] transition-colors"
                        >
                          <span>
                            {provider.connected
                              ? `Interroga ${provider.name}`
                              : `Controlla risposta ${provider.name}`}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </motion.div>
            )}

            {activeSection === 'archivio' && (
              <motion.div
                key="section-archivio"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-10"
              >
                <div className="flex flex-wrap items-end justify-between gap-6 border-b border-white/12 pb-8">
                  <div className="max-w-2xl space-y-3">
                    <p className="font-mono text-[11px] uppercase tracking-[0.26em] text-white/55">
                      04 · Storico Verifiche
                    </p>
                    <h2 className="text-2xl sm:text-4xl font-light tracking-[-0.015em] text-white leading-tight">
                      Archivio Audit e Risposte Validate
                    </h2>
                    <p className="text-sm sm:text-base text-white/70 leading-relaxed tabular-nums">
                      {sessions.length}{' '}
                      {sessions.length === 1 ? 'audit salvato' : 'audit salvati'} ·{' '}
                      {totalErrorsCaughtAcrossArchive}{' '}
                      {totalErrorsCaughtAcrossArchive === 1
                        ? 'errore rilevato finora'
                        : 'errori rilevati finora'}
                      .
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleNewSession}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-[#0A1D33] text-xs font-medium uppercase tracking-[0.16em] hover:bg-white/90 transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Nuovo controllo</span>
                  </button>
                </div>

                {sessions.length === 0 ? (
                  <div className="rounded-2xl border border-white/15 bg-white/[0.04] p-10 text-center space-y-4">
                    <p className="text-sm text-white/70">
                      Non hai ancora eseguito alcuna verifica. Avvia il tuo primo audit nella sezione Verifica.
                    </p>
                    <button
                      type="button"
                      onClick={handleNewSession}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-[#0A1D33] text-xs font-medium uppercase tracking-[0.16em] hover:bg-white/90 transition-colors"
                    >
                      <span>Vai alla Console di Audit</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                    {/* Session List */}
                    <div className="lg:col-span-5 divide-y divide-white/10 border border-white/15 rounded-2xl bg-white/[0.04] overflow-hidden">
                      {sessions.map((session) => {
                        const isSelected = session.id === activeSessionId;
                        const errorsCount = session.verificationLog.reduce(
                          (acc, item) => acc + item.review.errori_trovati.length,
                          0,
                        );
                        const formattedDate = new Date(session.createdAt).toLocaleDateString(
                          'it-IT',
                          { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' },
                        );
                        const previewText =
                          session.prompt.trim() ||
                          session.externalResponse?.trim() ||
                          'Audit senza testo';

                        return (
                          <div
                            key={session.id}
                            className={`flex items-start justify-between gap-3 p-4 transition-colors ${
                              isSelected ? 'bg-white/[0.11]' : 'hover:bg-white/[0.06]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setValidationError(null);
                                setActiveSessionId(session.id);
                              }}
                              className="flex-1 min-w-0 text-left space-y-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                            >
                              <div className="flex flex-wrap items-center gap-2 text-[11px] text-white/65 tabular-nums">
                                <span className="font-semibold text-white">
                                  {SOURCE_AI_LABELS[session.sourceAi]}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>{formattedDate}</span>
                                <span aria-hidden="true">·</span>
                                <span>{errorsCount} errori</span>
                              </div>
                              <p className="text-xs text-white/85 line-clamp-2 leading-relaxed">
                                {previewText}
                              </p>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDeleteSession(session.id)}
                              aria-label={`Elimina audit ${SOURCE_AI_LABELS[session.sourceAi]}`}
                              className="p-2 rounded-lg text-white/45 hover:text-white hover:bg-white/10 transition-colors shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    {/* Selected Audit Inspection Panel */}
                    <div className="lg:col-span-7">
                      {activeSession ? (
                        <div className="space-y-5">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <span className="text-xs uppercase tracking-[0.2em] text-white/60">
                              Dettaglio audit selezionato
                            </span>
                            <button
                              type="button"
                              onClick={() => void retrySession(activeSession)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-white/25 hover:border-white/65 text-xs uppercase tracking-[0.14em] text-white transition-colors"
                            >
                              <RotateCcw className="w-3 h-3" aria-hidden="true" />
                              <span>Ricarica nella Console</span>
                            </button>
                          </div>
                          {renderActiveSessionResults(true)}
                        </div>
                      ) : (
                        <div className="rounded-2xl border border-white/15 bg-white/[0.04] p-8 text-center">
                          <p className="text-sm text-white/65">
                            Seleziona un controllo dall’elenco a sinistra per ispezionare la risposta validata e il relativo Log di Verifica.
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </motion.div>
            )}

            {activeSection === 'sistema' && (
              <motion.div
                key="section-sistema"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-12"
              >
                <div className="flex flex-wrap items-end justify-between gap-6 border-b border-white/12 pb-8">
                  <div className="max-w-2xl space-y-3">
                    <p className="font-mono text-[11px] uppercase tracking-[0.26em] text-white/55">
                      05 · Architettura Multi-Step
                    </p>
                    <h2 className="text-2xl sm:text-4xl font-light tracking-[-0.015em] text-white leading-tight">
                      Protocollo Autonomo di Verifica e Autocorrezione
                    </h2>
                    <p className="text-sm sm:text-base text-white/70 leading-relaxed">
                      Ogni risposta generata o incollata attraversa tre fasi sequenziali gestite dal motore critico per eliminare errori di calcolo, deduzioni fallaci e omissioni prima dell’output definitivo.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSelectSection('verifica', { scrollToContent: true })}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-[#0A1D33] text-xs font-medium uppercase tracking-[0.16em] hover:bg-white/90 transition-colors whitespace-nowrap"
                  >
                    <span>Avvia un audit</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                {/* 3 Protocol Pillars */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {[
                    {
                      step: '01',
                      title: 'Sorgente AI o Bozza',
                      body: 'Acquisisce la risposta incollata da Claude, ChatGPT o Gemini oppure interroga direttamente il provider collegato lato server generando la prima bozza strutturata.',
                    },
                    {
                      step: '02',
                      title: 'Verifica Critica JSON',
                      body: 'Un Agente Revisore indipendente analizza la risposta rispetto alla richiesta originale, cercando allucinazioni, errori matematici e passaggi mancanti in formato strutturato.',
                    },
                    {
                      step: '03',
                      title: 'Loop di Autocorrezione',
                      body: 'Se vengono rilevate criticità, il correttore rigenera la risposta risolvendo ogni errore segnalato e ripete la verifica (fino a 3 tentativi massimi).',
                    },
                  ].map((pillar) => (
                    <article
                      key={pillar.step}
                      className="rounded-2xl border border-white/15 bg-white/[0.04] p-6 space-y-4"
                    >
                      <span className="font-mono text-xs tracking-[0.25em] text-white/50 tabular-nums block">
                        FASE {pillar.step}
                      </span>
                      <h3 className="text-lg font-light uppercase tracking-[0.14em] text-white">
                        {pillar.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-white/70 leading-relaxed">
                        {pillar.body}
                      </p>
                    </article>
                  ))}
                </div>

                {/* Live Telemetry Summary Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-white/12 pt-8">
                  <div className="p-5 rounded-2xl border border-white/12 bg-white/[0.03]">
                    <p className="text-[11px] uppercase tracking-[0.2em] text-white/55">
                      Provider collegati
                    </p>
                    <p className="text-3xl font-light text-white mt-2 tabular-nums">
                      {connectedCount} / {providers.length}
                    </p>
                  </div>
                  <div className="p-5 rounded-2xl border border-white/12 bg-white/[0.03]">
                    <p className="text-[11px] uppercase tracking-[0.2em] text-white/55">
                      Audit eseguiti
                    </p>
                    <p className="text-3xl font-light text-white mt-2 tabular-nums">
                      {sessions.length}
                    </p>
                  </div>
                  <div className="p-5 rounded-2xl border border-white/12 bg-white/[0.03]">
                    <p className="text-[11px] uppercase tracking-[0.2em] text-white/55">
                      Errori intercettati
                    </p>
                    <p className="text-3xl font-light text-white mt-2 tabular-nums">
                      {totalErrorsCaughtAcrossArchive}
                    </p>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      <NavigationOverlay
        isOpen={isMenuOpen}
        onClose={() => setIsMenuOpen(false)}
        activeSection={activeSection}
        onSelectSection={(id) => handleSelectSection(id, { scrollToContent: true })}
        onNewAudit={handleNewSession}
        onOpenConnectors={() => setIsConnectorsOpen(true)}
        sessionsCount={sessions.length}
        connectedProvidersCount={connectedCount}
        totalProvidersCount={providers.length}
      />

      <NewsDrawer
        isOpen={isNewsOpen}
        onClose={() => setIsNewsOpen(false)}
        providers={providers}
        sessions={sessions}
        onSelectSession={(id) => {
          setValidationError(null);
          setActiveSessionId(id);
          handleSelectSection('verifica', { scrollToContent: true });
        }}
        onOpenConnectors={() => setIsConnectorsOpen(true)}
      />

      <ConnectorsModal
        isOpen={isConnectorsOpen}
        onClose={() => setIsConnectorsOpen(false)}
        providers={providers}
        isLoading={isLoadingProviders}
        onRefresh={() => void fetchProviders()}
      />

      <FloatingShortcutPill />
    </div>
  );
}
