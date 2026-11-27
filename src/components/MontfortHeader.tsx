import { Menu, Newspaper } from 'lucide-react';
import { motion } from 'motion/react';
import { SECTIONS, type SectionId } from '../lib/sections';
import { BrandMark } from './BrandMark';

interface MontfortHeaderProps {
  activeSection: SectionId;
  onSelectSection: (id: SectionId) => void;
  isDark: boolean;
  isScrolled: boolean;
  newsCount: number;
  onOpenNews: () => void;
  onOpenMenu: () => void;
}

export function MontfortHeader({
  activeSection,
  onSelectSection,
  isDark,
  isScrolled,
  newsCount,
  onOpenNews,
  onOpenMenu,
}: MontfortHeaderProps) {
  const inkColor = isDark ? 'text-white' : 'text-[#14324D]';
  const underlineColor = isDark ? 'bg-white' : 'bg-[#14324D]';

  return (
    <header
      className={`fixed top-0 inset-x-0 z-40 transition-all duration-500 ${
        isScrolled
          ? isDark
            ? 'bg-[#071324]/75 backdrop-blur-md border-b border-white/10'
            : 'bg-[#EBF1F6]/80 backdrop-blur-md border-b border-[#14324D]/10'
          : 'bg-transparent'
      } ${inkColor}`}
    >
      <div className="max-w-[1440px] mx-auto px-5 sm:px-10 h-16 sm:h-20 flex items-center justify-between gap-6">
        {/* Brand Lockup */}
        <button
          type="button"
          onClick={() => {
            onSelectSection('verifica');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current"
        >
          <BrandMark className="w-5 h-5" />
          <span className="text-xs sm:text-sm font-light uppercase tracking-[0.28em]">
            Criterio
          </span>
        </button>

        {/* Horizontal Section Navigation */}
        <nav
          aria-label="Navigazione sezioni"
          className="hidden md:flex items-center gap-7 lg:gap-9"
        >
          {SECTIONS.map((sec) => {
            const isActive = sec.id === activeSection;
            return (
              <button
                key={sec.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectSection(sec.id)}
                className={`relative py-1.5 text-[11px] uppercase tracking-[0.24em] whitespace-nowrap shrink-0 transition-opacity duration-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current ${
                  isActive
                    ? 'opacity-100 font-medium'
                    : 'opacity-50 hover:opacity-100 font-normal'
                }`}
              >
                {sec.label}
                {isActive && (
                  <motion.span
                    layoutId="montfort-nav-underline"
                    transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                    className={`absolute left-0 right-0 bottom-0 h-[1.5px] ${underlineColor}`}
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Right Utility Actions: NEWS & MENU */}
        <div className="flex items-center gap-3 sm:gap-5 shrink-0">
          <button
            type="button"
            onClick={onOpenNews}
            aria-label="Apri aggiornamenti e stato audit"
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-[10px] uppercase tracking-[0.22em] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current ${
              isDark
                ? 'border-white/25 hover:border-white/70 hover:bg-white/10'
                : 'border-[#14324D]/25 hover:border-[#14324D]/70 hover:bg-[#14324D]/5'
            }`}
          >
            <Newspaper className="w-3 h-3" aria-hidden="true" />
            <span>NEWS</span>
            {newsCount > 0 && (
              <span className="tabular-nums opacity-75">· {newsCount}</span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenMenu}
            aria-label="Apri menu di navigazione completo"
            className="inline-flex items-center gap-2 py-1.5 text-[11px] uppercase tracking-[0.24em] opacity-85 hover:opacity-100 transition-opacity whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current"
          >
            <span className="hidden sm:inline">MENU</span>
            <Menu className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}
