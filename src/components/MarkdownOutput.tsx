import { useState } from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Check, Copy, ShieldCheck } from 'lucide-react';
import { SOURCE_AI_LABELS, type SourceAiId } from '../lib/pipeline';

interface MarkdownOutputProps {
  content: string;
  approved: boolean | null;
  sourceAi: SourceAiId;
  isDark?: boolean;
}

export function MarkdownOutput({
  content,
  approved,
  sourceAi,
  isDark = false,
}: MarkdownOutputProps) {
  const [copied, setCopied] = useState(false);
  const sourceLabel = SOURCE_AI_LABELS[sourceAi];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API fallback ignored if blocked
    }
  };

  return (
    <article
      aria-label="Risposta definitiva validata"
      className={`rounded-2xl border p-5 sm:p-7 transition-colors duration-500 ${
        isDark
          ? 'bg-white/[0.06] border-white/15 text-white'
          : 'bg-white/95 border-[#14324D]/15 text-[#14324D]'
      }`}
      data-testid="final-answer-card"
    >
      <div
        className={`flex items-center justify-between gap-4 pb-3.5 mb-5 border-b ${
          isDark ? 'border-white/12' : 'border-[#14324D]/12'
        }`}
      >
        <div
          className={`flex items-center gap-2 text-xs ${
            isDark ? 'text-white/70' : 'text-[#14324D]/70'
          }`}
        >
          <ShieldCheck
            className={`w-4 h-4 ${isDark ? 'text-sky-300' : 'text-[#14324D]'}`}
            aria-hidden="true"
          />
          <span className={`font-semibold ${isDark ? 'text-white' : 'text-[#14324D]'}`}>
            Risposta verificata ({sourceLabel})
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {approved === true
              ? 'Validata dal revisore critico'
              : 'Revisione completata'}
          </span>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copia la risposta validata"
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current ${
            isDark
              ? 'text-white/80 hover:text-white hover:bg-white/10'
              : 'text-[#14324D]/75 hover:text-[#14324D] hover:bg-[#14324D]/8'
          }`}
        >
          {copied ? (
            <>
              <Check
                className={`w-3.5 h-3.5 ${
                  isDark ? 'text-emerald-300' : 'text-[#15803D]'
                }`}
                aria-hidden="true"
              />
              <span>Copiato</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Copia</span>
            </>
          )}
        </button>
      </div>

      <div className={`prose-criterio ${isDark ? 'prose-criterio-dark' : ''}`}>
        <Markdown remarkPlugins={[remarkGfm]}>{content}</Markdown>
      </div>
    </article>
  );
}
