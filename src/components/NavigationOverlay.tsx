import { useEffect } from 'react';
import { ArrowRight, Link2, Plus, X } from 'lucide-react';
import { motion } from 'motion/react';
import { SECTIONS, type SectionId } from '../lib/sections';
import { BrandMark } from './BrandMark';

interface NavigationOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  activeSection: SectionId;
  onSelectSection: (id: SectionId) => void;
  onNewAudit: () => void;
  onOpenConnectors: () => void;
  sessionsCount: number;
  connectedProvidersCount: number;
  totalProvidersCount: number;
}

export function NavigationOverlay({
  isOpen,
  onClose,
  activeSection,
  onSelectSection,
  onNewAudit,
  onOpenConnectors,
  sessionsCount,
  connectedProvidersCount,
  totalProvidersCount,
}: NavigationOverlayProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Menu di navigazione completo"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.25 }}
      className="fixed inset-0 z-50 bg-[#071426]/96 backdrop-blur-lg text-white flex flex-col justify-between p-6 sm:p-10 overflow-y-auto"
    >
      <div className="max-w-[1440px] w-full mx-auto flex items-center justify-between gap-4">
        <div className="inline-flex items-center gap-2.5">
          <BrandMark className="w-5 h-5" />
          <span className="text-xs sm:text-sm font-light uppercase tracking-[0.28em]">
            Criterio
          </span>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Chiudi menu completo"
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full border border-white/25 hover:border-white/70 hover:bg-white/10 text-[11px] uppercase tracking-[0.22em] transition-colors"
        >
          <span>CHIUDI</span>
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="max-w-4xl w-full mx-auto my-10 space-y-2">
        <p className="text-[11px] uppercase tracking-[0.26em] text-white/50 mb-4">
          Indice sezioni
        </p>

        <div className="divide-y divide-white/10 border-y border-white/10">
          {SECTIONS.map((sec) => {
            const isActive = sec.id === activeSection;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => {
                  onSelectSection(sec.id);
                  onClose();
                }}
                className="w-full py-4 sm:py-5 flex items-center justify-between gap-4 text-left group hover:px-2 transition-all"
              >
                <div className="flex items-baseline gap-5 sm:gap-8 min-w-0">
                  <span className="font-mono text-xs text-white/45 tabular-nums">
                    {sec.index}
                  </span>
                  <div className="min-w-0">
                    <span
                      className={`block text-xl sm:text-3xl font-light uppercase tracking-[0.25em] transition-opacity ${
                        isActive ? 'opacity-100' : 'opacity-65 group-hover:opacity-100'
                      }`}
                    >
                      {sec.label}
                    </span>
                    <span className="block text-xs text-white/55 mt-1 truncate">
                      {sec.subtitle}
                    </span>
                  </div>
                </div>

                <ArrowRight
                  className="w-4 h-4 text-white/50 group-hover:text-white group-hover:translate-x-1 transition-all shrink-0"
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>
      </div>

      <div className="max-w-[1440px] w-full mx-auto flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-white/10">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => {
              onNewAudit();
              onClose();
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white text-[#0A1D33] text-xs font-medium uppercase tracking-[0.18em] hover:bg-white/90 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Nuovo controllo</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenConnectors();
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-white/25 hover:border-white/60 text-xs uppercase tracking-[0.18em] transition-colors"
          >
            <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="tabular-nums">
              Connettori ({connectedProvidersCount}/{totalProvidersCount})
            </span>
          </button>
        </div>

        <p className="text-xs text-white/55 tabular-nums">
          {sessionsCount} {sessionsCount === 1 ? 'audit salvato' : 'audit salvati'} in archivio
        </p>
      </div>
    </motion.div>
  );
}
