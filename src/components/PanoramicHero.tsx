import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowDown } from 'lucide-react';
import { motion } from 'motion/react';
import { SECTIONS, type SectionConfig, type SectionId } from '../lib/sections';
import { BrandMark } from './BrandMark';

interface PanoramicHeroProps {
  activeSection: SectionId;
  isTransitioning: boolean;
  isDark: boolean;
  onSelectSection: (id: SectionId) => void;
  onDiscoverClick: () => void;
}

const LIGHT_BEAMS = [
  { left: '12%', width: '110px', opacity: 0.35, delay: '0s' },
  { left: '29%', width: '180px', opacity: 0.25, delay: '1.4s' },
  { left: '52%', width: '240px', opacity: 0.42, delay: '0.6s' },
  { left: '74%', width: '150px', opacity: 0.28, delay: '2.1s' },
  { left: '88%', width: '95px', opacity: 0.22, delay: '0.9s' },
];

export function PanoramicHero({
  activeSection,
  isTransitioning,
  isDark,
  onSelectSection,
  onDiscoverClick,
}: PanoramicHeroProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [translateX, setTranslateX] = useState(0);

  const currentConfig: SectionConfig =
    SECTIONS.find((s) => s.id === activeSection) ?? SECTIONS[0];

  const inkClass = isDark ? 'text-white' : 'text-[#14324D]';
  const borderClass = isDark ? 'border-white/30' : 'border-[#14324D]/30';
  const lineClass = isDark ? 'bg-white/20' : 'bg-[#14324D]/15';

  const recomputeOffset = () => {
    const container = containerRef.current;
    const activeEl = itemRefs.current[activeSection];
    if (!container || !activeEl) return;

    const containerCenter = container.clientWidth / 2;
    const itemCenter = activeEl.offsetLeft + activeEl.offsetWidth / 2;
    setTranslateX(containerCenter - itemCenter);
  };

  useLayoutEffect(() => {
    recomputeOffset();
  }, [activeSection]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new ResizeObserver(() => {
      recomputeOffset();
    });
    observer.observe(container);
    window.addEventListener('resize', recomputeOffset);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', recomputeOffset);
    };
  }, [activeSection]);

  return (
    <section
      aria-label="Panoramica sezioni Criterio"
      className={`relative h-screen min-h-[620px] w-full overflow-hidden flex flex-col justify-between transition-colors duration-700 ${inkClass}`}
      style={{
        background: isTransitioning
          ? 'radial-gradient(ellipse 95% 75% at 50% 30%, #F7FAFD 0%, #E7F0F7 55%, #D5E2EE 100%)'
          : currentConfig.bgStyle,
      }}
    >
      {/* Dynamic Atmospheric Light Beams / Mist Veil */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 transition-opacity duration-700 ${
          isTransitioning ? 'opacity-100' : 'opacity-75'
        }`}
      >
        {LIGHT_BEAMS.map((beam, i) => (
          <div
            key={i}
            className={`absolute inset-y-[-10%] blur-2xl ${
              isTransitioning ? 'animate-beam-fast' : 'animate-beam-slow'
            }`}
            style={{
              left: beam.left,
              width: beam.width,
              animationDelay: beam.delay,
              background: `linear-gradient(180deg, transparent 0%, ${
                isTransitioning ? 'rgba(255,255,255,0.85)' : currentConfig.beamTint
              } 48%, transparent 100%)`,
            }}
          />
        ))}

        {/* Soft Horizon Atmospheric Glow */}
        <div
          className="absolute inset-x-0 bottom-0 h-1/3 transition-opacity duration-700"
          style={{
            background: isDark
              ? 'linear-gradient(180deg, transparent 0%, rgba(5, 16, 30, 0.55) 100%)'
              : 'linear-gradient(180deg, transparent 0%, rgba(215, 227, 238, 0.55) 100%)',
          }}
        />
      </div>

      {/* Top Spacer for Fixed Header */}
      <div className="relative z-10 h-20 shrink-0" />

      {/* Center: Panoramic Horizontal Ribbon Carousel */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center w-full">
        {/* Subtle Index Marker Above Active Title */}
        <div className="flex items-center gap-3 mb-6 sm:mb-8">
          <span className={`h-px w-8 ${lineClass}`} />
          <span className="font-mono text-[11px] tracking-[0.28em] tabular-nums opacity-70">
            {currentConfig.index} / 0{SECTIONS.length}
          </span>
          <span className={`h-px w-8 ${lineClass}`} />
        </div>

        {/* Continuous Horizontal Ribbon */}
        <div
          ref={containerRef}
          className="w-full overflow-hidden py-3"
          data-testid="panoramic-ribbon"
        >
          <motion.div
            className="flex items-center whitespace-nowrap will-change-transform"
            animate={{ x: translateX }}
            transition={{ duration: 0.72, ease: [0.16, 1, 0.3, 1] }}
          >
            {SECTIONS.map((sec, idx) => {
              const isActive = sec.id === activeSection;
              return (
                <div key={sec.id} className="inline-flex items-center shrink-0">
                  <button
                    ref={(el) => {
                      itemRefs.current[sec.id] = el;
                    }}
                    type="button"
                    onClick={() => onSelectSection(sec.id)}
                    aria-label={`Sezione ${sec.label}`}
                    className={`inline-flex items-center gap-4 sm:gap-6 px-6 sm:px-10 py-2 transition-all duration-500 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current ${
                      isActive
                        ? 'opacity-100 scale-100'
                        : 'opacity-25 hover:opacity-65 scale-95'
                    }`}
                  >
                    {isActive && (
                      <BrandMark className="w-6 h-6 sm:w-8 sm:h-8 shrink-0" />
                    )}
                    <span className="text-2xl sm:text-4xl lg:text-[2.85rem] font-light uppercase tracking-[0.3em] leading-none">
                      {sec.label}
                    </span>
                  </button>

                  {idx < SECTIONS.length - 1 && (
                    <span
                      aria-hidden="true"
                      className="text-xl sm:text-2xl font-light opacity-30 px-2 sm:px-4 select-none"
                    >
                      ·
                    </span>
                  )}
                </div>
              );
            })}
          </motion.div>
        </div>

        {/* Active Section Description */}
        <motion.p
          key={currentConfig.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 0.82, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="mt-6 sm:mt-8 max-w-xl px-6 text-center text-xs sm:text-sm font-light tracking-[0.04em] leading-relaxed"
        >
          {currentConfig.subtitle}
        </motion.p>
      </div>

      {/* Hero Footer: SCROLL DOWN TO DISCOVER + Circular Animated Arrow */}
      <div className="relative z-10 w-full max-w-[1440px] mx-auto px-5 sm:px-10 pb-7 sm:pb-10 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onDiscoverClick}
          className="text-left text-[10px] sm:text-[11px] font-light uppercase tracking-[0.26em] opacity-75 hover:opacity-100 transition-opacity focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current"
        >
          SCROLL DOWN TO DISCOVER
        </button>

        <button
          type="button"
          onClick={onDiscoverClick}
          aria-label="Scorri verso il basso per scoprire la sezione"
          className={`group w-11 h-11 rounded-full border ${borderClass} flex items-center justify-center transition-all duration-300 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current ${
            isDark ? 'hover:bg-white/10' : 'hover:bg-[#14324D]/8'
          }`}
        >
          <motion.span
            animate={{ y: [0, 3, 0] }}
            transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
            className="inline-flex"
          >
            <ArrowDown className="w-4 h-4" aria-hidden="true" />
          </motion.span>
        </button>
      </div>
    </section>
  );
}
