import { CheckCircle2, Link2, RefreshCw, Unplug, X } from 'lucide-react';
import type { ProviderInfo } from '../types/session';

interface ConnectorsModalProps {
  isOpen: boolean;
  onClose: () => void;
  providers: ProviderInfo[];
  isLoading: boolean;
  onRefresh: () => void;
}

export function ConnectorsModal({
  isOpen,
  onClose,
  providers,
  isLoading,
  onRefresh,
}: ConnectorsModalProps) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="connectors-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <button
        type="button"
        aria-label="Chiudi finestra connettori"
        onClick={onClose}
        className="fixed inset-0 bg-[#071324]/55 backdrop-blur-xs"
      />

      <div className="relative z-10 w-full max-w-lg bg-[#F5F8FB] text-[#14324D] border border-[#14324D]/15 rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-[#14324D]/12">
          <div className="flex items-center gap-2.5">
            <Link2 className="w-4 h-4 text-[#14324D]" aria-hidden="true" />
            <h2
              id="connectors-modal-title"
              className="text-sm font-medium uppercase tracking-[0.2em] text-[#14324D]"
            >
              Connettori AI esterni
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              aria-label="Aggiorna stato connettori"
              className="p-1.5 text-[#14324D]/70 hover:text-[#14324D] hover:bg-[#14324D]/8 rounded-lg transition-colors"
            >
              <RefreshCw
                className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Chiudi pannello connettori"
              className="p-1.5 text-[#14324D]/70 hover:text-[#14324D] hover:bg-[#14324D]/8 rounded-lg transition-colors"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-xs text-[#14324D]/75 leading-relaxed">
            Collega i provider AI tramite le variabili d’ambiente server (<code className="font-mono bg-[#14324D]/8 px-1 py-0.5 rounded text-[#14324D]">Secrets</code>) per interrogarli direttamente e sottoporre automaticamente le loro risposte al revisore critico. Puoi comunque controllare in ogni momento qualsiasi risposta copiata da Claude, ChatGPT o Gemini nella scheda <strong>Controlla risposta AI</strong>.
          </p>

          <div className="divide-y divide-[#14324D]/10 border border-[#14324D]/15 rounded-xl bg-white">
            {providers.map((provider) => (
              <div
                key={provider.id}
                className="flex items-center justify-between gap-4 px-4 py-3.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#14324D]">
                    <span>{provider.name}</span>
                    <span className="text-xs font-normal text-[#14324D]/60">
                      {provider.vendor}
                    </span>
                  </div>
                  <p className="text-xs text-[#14324D]/65 mt-0.5 font-mono truncate">
                    {provider.model} · {provider.envVar}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 text-xs font-medium shrink-0">
                  {provider.connected ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-[#15803D]" aria-hidden="true" />
                      <span className="text-[#15803D]">Collegato</span>
                    </>
                  ) : (
                    <>
                      <Unplug className="w-4 h-4 text-[#64748B]" aria-hidden="true" />
                      <span className="text-[#64748B]">Non configurato</span>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium uppercase tracking-[0.16em] text-white bg-[#14324D] hover:bg-[#0D2338] rounded-lg transition-colors"
            >
              Chiudi
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
