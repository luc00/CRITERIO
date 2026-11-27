import { useEffect, useRef, useState } from 'react';

interface CustomCursorProps {
  isDark: boolean;
}

export function CustomCursor({ isDark }: CustomCursorProps) {
  const cursorRef = useRef<HTMLDivElement | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [isHoveringInteractive, setIsHoveringInteractive] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(pointer: fine)');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!mediaQuery.matches || reducedMotion.matches) {
      return;
    }

    setEnabled(true);

    let targetX = -100;
    let targetY = -100;
    let currentX = -100;
    let currentY = -100;
    let frameId = 0;

    const handleMove = (e: MouseEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;

      const target = e.target as HTMLElement | null;
      const interactive = Boolean(
        target?.closest('button, a, input, textarea, select, [role="button"], [role="tab"]'),
      );
      setIsHoveringInteractive(interactive);
    };

    const handleLeave = () => {
      targetX = -100;
      targetY = -100;
    };

    const tick = () => {
      currentX += (targetX - currentX) * 0.16;
      currentY += (targetY - currentY) * 0.16;

      if (cursorRef.current) {
        cursorRef.current.style.transform = `translate3d(${currentX}px, ${currentY}px, 0)`;
      }
      frameId = window.requestAnimationFrame(tick);
    };

    window.addEventListener('mousemove', handleMove, { passive: true });
    document.addEventListener('mouseleave', handleLeave);
    frameId = window.requestAnimationFrame(tick);

    return () => {
      window.removeEventListener('mousemove', handleMove);
      document.removeEventListener('mouseleave', handleLeave);
      window.cancelAnimationFrame(frameId);
    };
  }, []);

  if (!enabled) return null;

  return (
    <div
      ref={cursorRef}
      aria-hidden="true"
      className="hidden lg:block pointer-events-none fixed top-0 left-0 z-[70] -ml-4 -mt-4 will-change-transform"
    >
      <div
        className={`w-8 h-8 rounded-full border transition-[transform,border-color,opacity] duration-200 ${
          isHoveringInteractive ? 'scale-150 opacity-80' : 'scale-100 opacity-50'
        } ${isDark ? 'border-white/75' : 'border-[#14324D]/65'}`}
      />
    </div>
  );
}
