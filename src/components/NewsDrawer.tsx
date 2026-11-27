import { CheckCircle2, Link2, Unplug, X } from 'lucide-react';
import { SOURCE_AI_LABELS } from '../lib/pipeline';
import type { ProviderInfo, VerificationSession } from '../types/session';

interface NewsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  providers: ProviderInfo[];
  sessions: VerificationSession[];
  onSelectSession: (id: string) => void;
  onOpenConnectors: () => void;
}

export function NewsDrawer({
  isOpen,
  onClose,
  providers,
  sessions,
  onSelectSession,
  onOpenConnectors,
}: NewsDrawerProps) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="news-drawer-title"
      className="fixed inset-0 z-50 flex justify-end"
    >
      <button
        type="button"
        aria-label="Chiudi pannello aggiornamenti"
        onClick={onClose}
        className="fixed inset-0 bg-[#071324]/45 backdrop-blur-xs"
      />

      <aside className="relative z-10 w-full max-w-md h-full bg-[#F5F8FB] text-[#14324D] border-l border-[#14324D]/15 shadow-2xl flex flex-col">
        <div className="flex items-center justify-between gap-4 px-6 py-5 border-b border-[#14324D]/12">
          <div>
            <p className="text-[10px] uppercase tracking-[0.24em] text-[#14324D]/60">
              Aggiornamenti sistema
            </p>
            <h2
              id="news-drawer-title"
              className="text-lg font-light uppercase tracking-[0.18em] text-[#14324D] mt-0.5"
            >
              NEWS & STATO AUDIT
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi aggiornamenti"
            className="p-2 rounded-full border border-[#14324D]/20 hover:bg-[#14324D]/5 transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Live Provider Connections */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-[11px] uppercase tracking-[0.2em] text-[#14324D]/65 font-medium">
                Stato Connettori AI
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenConnectors();
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#14324D] hover:underline"
              >
                <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Dettagli</span>
              </button>
            </div>

            <div className="divide-y divide-[#14324D]/10 border border-[#14324D]/15 rounded-xl bg-white">
              {providers.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between px-4 py-3 text-xs"
                >
                  <div>
                    <span className="font-semibold text-[#14324D]">{p.name}</span>
                    <span className="text-[#14324D]/60 ml-2">{p.model}</span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    {p.connected ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
                        <span className="text-[#15803D]">Attivo</span>
                      </>
                    ) : (
                      <>
                        <Unplug className="w-3.5 h-3.5 text-[#64748B]" aria-hidden="true" />
                        <span className="text-[#64748B]">Offline</span>
                      </>
                    )}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Recent Audit Activity */}
          <div className="space-y-3">
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#14324D]/65 font-medium">
              Ultime verifiche eseguite
            </p>

            {sessions.length === 0 ? (
              <p className="text-xs text-[#14324D]/65 bg-white border border-[#14324D]/12 rounded-xl p-4 leading-relaxed">
                Nessun audit registrato finora. Invia una risposta di Claude, ChatGPT o Gemini nella sezione Verifica.
              </p>
            ) : (
              <div className="space-y-2.5">
                {sessions.slice(0, 6).map((s) => {
                  const errorsFound = s.verificationLog.reduce(
                    (acc, item) => acc + item.review.errori_trovati.length,
                    0,
                  );
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        onSelectSession(s.id);
                        onClose();
                      }}
                      className="w-full text-left p-3.5 rounded-xl bg-white border border-[#14324D]/15 hover:border-[#14324D]/50 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[#14324D]/65 tabular-nums">
                        <span className="font-semibold text-[#14324D]">
                          {SOURCE_AI_LABELS[s.sourceAi]}
                        </span>
                        <span>
                          {errorsFound} errori rilevati · {s.attempt}/{s.maxAttempts}
                        </span>
                      </div>
                      <p className="text-xs text-[#14324D] mt-1 line-clamp-2 leading-relaxed">
                        {s.prompt || s.externalResponse}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
