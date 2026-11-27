import { Link2, Plus, Trash2, X } from 'lucide-react';
import { SOURCE_AI_LABELS } from '../lib/pipeline';
import type { ProviderInfo, VerificationSession } from '../types/session';

interface SessionSidebarProps {
  sessions: VerificationSession[];
  activeSessionId: string | null;
  onSelectSession: (id: string) => void;
  onNewSession: () => void;
  onDeleteSession: (id: string) => void;
  providers: ProviderInfo[];
  onOpenConnectors: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

export function SessionSidebar({
  sessions,
  activeSessionId,
  onSelectSession,
  onNewSession,
  onDeleteSession,
  providers,
  onOpenConnectors,
  isMobileOpen,
  onCloseMobile,
}: SessionSidebarProps) {
  const connectedCount = providers.filter((p) => p.connected).length;

  const sidebarBody = (
    <div className="flex flex-col h-full bg-[#ECEAE2] border-r border-[#DEDAD0] w-[260px]">
      <div className="flex items-center justify-between gap-3 px-4 py-4 border-b border-[#DEDAD0]">
        <span className="font-serif-editorial text-lg font-semibold tracking-tight text-[#1F1E1B] whitespace-nowrap shrink-0">
          Criterio
        </span>
        {isMobileOpen && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Chiudi menu laterale"
            className="lg:hidden p-1.5 text-[#6B675E] hover:text-[#1F1E1B] rounded-md"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="p-3 space-y-2 border-b border-[#E4E1D7]">
        <button
          type="button"
          onClick={() => {
            onNewSession();
            onCloseMobile();
          }}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#D97757] hover:bg-[#C66647] rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D97757]"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Nuovo controllo</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenConnectors();
            onCloseMobile();
          }}
          className="w-full inline-flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium text-[#3D3A33] bg-[#F5F4EF] hover:bg-white border border-[#DCD8CC] rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D97757]"
        >
          <span className="inline-flex items-center gap-1.5">
            <Link2 className="w-3.5 h-3.5 text-[#D97757]" aria-hidden="true" />
            <span>Connettori AI</span>
          </span>
          <span className="text-[11px] text-[#6E6A61] tabular-nums">
            {connectedCount}/{providers.length || 3} attivi
          </span>
        </button>
      </div>

      <nav aria-label="Cronologia verifiche" className="flex-1 overflow-y-auto p-2.5 space-y-1">
        <p className="px-2.5 py-1.5 text-xs font-medium text-[#757168]">
          Audit recenti
        </p>

        {sessions.length === 0 ? (
          <p className="px-2.5 py-3 text-xs text-[#8A857A] leading-relaxed">
            Nessun audit salvato. Incolla una risposta di Claude, ChatGPT o Gemini oppure interroga un modello collegato.
          </p>
        ) : (
          sessions.map((session) => {
            const isActive = session.id === activeSessionId;
            const statusText =
              session.phase === 'validated'
                ? session.approved
                  ? 'Validato'
                  : 'Con riserve'
                : session.phase === 'error'
                  ? 'Errore'
                  : 'In corso';
            const sourceLabel = SOURCE_AI_LABELS[session.sourceAi] ?? 'AI';
            const previewText =
              session.prompt.trim() ||
              session.externalResponse?.trim() ||
              `Audit ${sourceLabel}`;

            return (
              <div
                key={session.id}
                className={`group flex items-start gap-1 rounded-lg transition-colors ${
                  isActive ? 'bg-[#E2DFD5]' : 'hover:bg-[#E6E3DA]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectSession(session.id);
                    onCloseMobile();
                  }}
                  className="flex-1 min-w-0 text-left px-2.5 py-2 rounded-lg focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#D97757]"
                >
                  <p
                    className={`text-xs leading-snug line-clamp-2 ${
                      isActive ? 'font-semibold text-[#1F1E1B]' : 'font-medium text-[#3D3A33]'
                    }`}
                  >
                    {previewText}
                  </p>
                  <p className="text-[11px] text-[#6E6A61] mt-1 tabular-nums truncate">
                    {sourceLabel} · {statusText} · {session.attempt}/{session.maxAttempts}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => onDeleteSession(session.id)}
                  aria-label={`Elimina audit: ${previewText.slice(0, 32)}`}
                  className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-2 text-[#858076] hover:text-[#B91C1C] transition-opacity shrink-0 rounded-md"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            );
          })
        )}
      </nav>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0 h-screen sticky top-0">
        {sidebarBody}
      </aside>

      {isMobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <button
            type="button"
            aria-label="Chiudi sfondo menu"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-[#1F1E1B]/35"
          />
          <aside className="relative z-50 h-full">{sidebarBody}</aside>
        </div>
      )}
    </>
  );
}
