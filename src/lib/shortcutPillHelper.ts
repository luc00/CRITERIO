import type { VerificationLogEntry } from './pipeline';

export type HallucinationVerdict =
  | 'Affidabile'
  | 'Dubbio'
  | 'Rischio Allucinazione';

export interface QuickAuditAnalysis {
  verdict: HallucinationVerdict;
  summary: string;
  reasons: string[];
  correctedText?: string;
  checksCount: number;
}

const HIGH_RISK_PATTERN =
  /allucinaz|inventat|inesistent|fals[oaie]|calcol|errat|contraddizion|sbagliat|impossibil/i;

export function classifyAuditOutcome(
  verificationLog: VerificationLogEntry[],
  approved: boolean | null,
  finalAnswer: string,
): QuickAuditAnalysis {
  const initialEntry = verificationLog[0];

  if (!initialEntry) {
    return {
      verdict: approved === true ? 'Affidabile' : 'Dubbio',
      summary:
        approved === true
          ? 'Nessuna allucinazione o contraddizione rilevata.'
          : 'Verifica completata con margine di incertezza.',
      reasons: [],
      correctedText: approved === true ? undefined : finalAnswer.trim() || undefined,
      checksCount: verificationLog.length,
    };
  }

  const initialErrors = initialEntry.review.errori_trovati;
  if (initialEntry.review.approvato && initialErrors.length === 0) {
    return {
      verdict: 'Affidabile',
      summary:
        initialEntry.review.suggerimenti_correzione ||
        'Affermazioni coerenti: nessuna allucinazione, contraddizione o dato sospetto rilevato.',
      reasons: [],
      checksCount: verificationLog.length,
    };
  }

  const hasSevereSignal = initialErrors.some((err) => HIGH_RISK_PATTERN.test(err));
  const verdict: HallucinationVerdict =
    approved === false || initialErrors.length >= 2 || hasSevereSignal
      ? 'Rischio Allucinazione'
      : 'Dubbio';

  return {
    verdict,
    summary:
      initialEntry.review.suggerimenti_correzione ||
      'Sono state rilevate possibili imprecisioni o dati non coerenti.',
    reasons: initialErrors,
    correctedText: finalAnswer.trim() || undefined,
    checksCount: verificationLog.length,
  };
}

export function formatPillErrorMessage(rawMessage: string): string {
  const trimmed = rawMessage.trim();
  if (!trimmed) {
    return 'Impossibile completare l’analisi anti-allucinazioni.';
  }

  if (
    trimmed.includes('503') ||
    trimmed.includes('UNAVAILABLE') ||
    trimmed.includes('high demand')
  ) {
    return 'Il modello AI è temporaneamente sovraccarico (503). Riprova tra qualche istante.';
  }

  if (trimmed.includes('429') || trimmed.includes('RESOURCE_EXHAUSTED')) {
    return 'Limite di richieste raggiunto per il modello AI. Attendi qualche istante e riprova.';
  }

  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed) as { error?: { message?: string }; message?: string };
      if (typeof parsed?.error?.message === 'string') {
        return parsed.error.message;
      }
      if (typeof parsed?.message === 'string') {
        return parsed.message;
      }
    } catch {
      // Fall back to trimmed text
    }
  }

  return trimmed;
}

