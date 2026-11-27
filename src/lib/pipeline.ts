export type SourceAiId = 'claude' | 'chatgpt' | 'gemini' | 'other';
export type AuditMode = 'audit_pasted' | 'query_and_audit';

export const SOURCE_AI_LABELS: Record<SourceAiId, string> = {
  claude: 'Claude',
  chatgpt: 'ChatGPT',
  gemini: 'Gemini',
  other: 'Altra AI',
};

export interface ReviewResult {
  approvato: boolean;
  errori_trovati: string[];
  suggerimenti_correzione: string;
}

export type PipelinePhase =
  | 'idle'
  | 'drafting'
  | 'reviewing'
  | 'correcting'
  | 'validated'
  | 'error';

export interface VerificationLogEntry {
  attempt: number;
  maxAttempts: number;
  stage: 'initial' | 'correction';
  timestamp: string;
  review: ReviewResult;
  correctedInNextStep: boolean;
}

export type PipelineEvent =
  | {
      type: 'status';
      phase: 'drafting' | 'reviewing' | 'correcting';
      attempt: number;
      maxAttempts: number;
      message: string;
      latestReview?: ReviewResult;
    }
  | {
      type: 'log_entry';
      entry: VerificationLogEntry;
    }
  | {
      type: 'complete';
      finalAnswer: string;
      approved: boolean;
      attemptsUsed: number;
      maxAttempts: number;
      message: string;
      verificationLog: VerificationLogEntry[];
    }
  | {
      type: 'error';
      message: string;
      code?: string;
    };

export interface PipelineInput {
  mode?: AuditMode;
  sourceAi?: SourceAiId;
  prompt: string;
  externalResponse?: string;
}

export interface PipelineModelAdapters {
  generateDraft: (prompt: string, sourceAi: SourceAiId) => Promise<string>;
  reviewDraft: (
    prompt: string,
    draft: string,
    attempt: number,
    sourceAi: SourceAiId,
  ) => Promise<ReviewResult>;
  correctDraft: (
    prompt: string,
    previousDraft: string,
    review: ReviewResult,
    nextAttempt: number,
    sourceAi: SourceAiId,
  ) => Promise<string>;
}

export interface PipelineRunResult {
  finalAnswer: string;
  approved: boolean;
  attemptsUsed: number;
  verificationLog: VerificationLogEntry[];
}

export const DEFAULT_MAX_ATTEMPTS = 3;

export function normalizeReviewResult(raw: Partial<ReviewResult> | unknown): ReviewResult {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const approvato = Boolean(obj.approvato);

  const rawErrors = Array.isArray(obj.errori_trovati) ? obj.errori_trovati : [];
  const errori_trovati = rawErrors
    .map((item) => (typeof item === 'string' ? item.trim() : String(item ?? '').trim()))
    .filter((item) => item.length > 0);

  let suggerimenti_correzione =
    typeof obj.suggerimenti_correzione === 'string'
      ? obj.suggerimenti_correzione.trim()
      : '';

  if (!approvato && errori_trovati.length === 0) {
    errori_trovati.push(
      'Il revisore ha rilevato incongruenze o incompletezze che richiedono una riformulazione più rigorosa.',
    );
  }

  if (!approvato && !suggerimenti_correzione) {
    suggerimenti_correzione =
      'Rivedi tutti i passaggi logici, verifica ogni calcolo e assicurati che tutte le affermazioni siano coerenti con la richiesta originale.';
  }

  if (approvato && !suggerimenti_correzione) {
    suggerimenti_correzione =
      'Nessuna correzione necessaria: la risposta soddisfa i criteri di qualità.';
  }

  return {
    approvato,
    errori_trovati,
    suggerimenti_correzione,
  };
}

export function parseReviewJson(rawText: string): ReviewResult {
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  if (!cleaned) {
    throw new Error('Risposta vuota ricevuta dall’agente revisore.');
  }

  const parsed = JSON.parse(cleaned) as unknown;
  return normalizeReviewResult(parsed);
}

function throwIfAborted(signal?: AbortSignal) {
  if (signal?.aborted) {
    throw new Error('PIPELINE_ABORTED');
  }
}

export async function runVerificationPipeline(
  input: string | PipelineInput,
  adapters: PipelineModelAdapters,
  emit: (event: PipelineEvent) => void,
  options?: { maxAttempts?: number; signal?: AbortSignal },
): Promise<PipelineRunResult> {
  const normalized: PipelineInput =
    typeof input === 'string'
      ? { mode: 'query_and_audit', sourceAi: 'gemini', prompt: input }
      : input;

  const mode: AuditMode = normalized.mode ?? 'query_and_audit';
  const sourceAi: SourceAiId = normalized.sourceAi ?? 'gemini';
  const sourceLabel = SOURCE_AI_LABELS[sourceAi];
  const trimmedPrompt = normalized.prompt.trim();
  const trimmedExternalResponse = (normalized.externalResponse ?? '').trim();

  if (mode === 'query_and_audit' && !trimmedPrompt) {
    throw new Error('Inserisci una richiesta valida prima di avviare la verifica.');
  }
  if (mode === 'audit_pasted' && !trimmedExternalResponse) {
    throw new Error(
      `Incolla la risposta di ${sourceLabel} che vuoi controllare prima di avviare l’audit.`,
    );
  }

  const maxAttempts = Math.max(1, options?.maxAttempts ?? DEFAULT_MAX_ATTEMPTS);
  const signal = options?.signal;
  const verificationLog: VerificationLogEntry[] = [];

  throwIfAborted(signal);

  let currentDraft: string;
  const auditPromptContext =
    trimmedPrompt ||
    `Verifica l’accuratezza fattuale, logica e matematica di questa risposta generata da ${sourceLabel}.`;

  if (mode === 'audit_pasted') {
    emit({
      type: 'status',
      phase: 'drafting',
      attempt: 1,
      maxAttempts,
      message: `Step 1: Acquisizione risposta di ${sourceLabel}...`,
    });
    currentDraft = trimmedExternalResponse;
  } else {
    emit({
      type: 'status',
      phase: 'drafting',
      attempt: 1,
      maxAttempts,
      message:
        sourceAi === 'gemini'
          ? 'Step 1: Generazione bozza...'
          : `Step 1: Interrogazione ${sourceLabel} e acquisizione bozza...`,
    });
    currentDraft = await adapters.generateDraft(auditPromptContext, sourceAi);
  }

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    throwIfAborted(signal);

    // Fase 2: Verifica Critica (Agente Revisore)
    emit({
      type: 'status',
      phase: 'reviewing',
      attempt,
      maxAttempts,
      message: `Step 2: Controllo qualità e verifica errori (${sourceLabel})...`,
    });

    const rawReview = await adapters.reviewDraft(
      auditPromptContext,
      currentDraft,
      attempt,
      sourceAi,
    );
    const review = normalizeReviewResult(rawReview);
    const willCorrect = !review.approvato && attempt < maxAttempts;

    const entry: VerificationLogEntry = {
      attempt,
      maxAttempts,
      stage: attempt === 1 ? 'initial' : 'correction',
      timestamp: new Date().toISOString(),
      review,
      correctedInNextStep: willCorrect,
    };

    verificationLog.push(entry);
    emit({ type: 'log_entry', entry });

    if (review.approvato) {
      emit({
        type: 'complete',
        finalAnswer: currentDraft,
        approved: true,
        attemptsUsed: attempt,
        maxAttempts,
        message: 'Validato!',
        verificationLog,
      });

      return {
        finalAnswer: currentDraft,
        approved: true,
        attemptsUsed: attempt,
        verificationLog,
      };
    }

    if (attempt >= maxAttempts) {
      break;
    }

    // Fase 3: Loop di Autocorrezione
    throwIfAborted(signal);
    const nextAttempt = attempt + 1;

    emit({
      type: 'status',
      phase: 'correcting',
      attempt: nextAttempt,
      maxAttempts,
      message: `Step 3: Errore rilevato nella risposta di ${sourceLabel}, autocorrezione in corso (Tentativo ${nextAttempt}/${maxAttempts})...`,
      latestReview: review,
    });

    currentDraft = await adapters.correctDraft(
      auditPromptContext,
      currentDraft,
      review,
      nextAttempt,
      sourceAi,
    );
  }

  // Limite tentativi raggiunto
  emit({
    type: 'complete',
    finalAnswer: currentDraft,
    approved: false,
    attemptsUsed: maxAttempts,
    maxAttempts,
    message: `Verifica completata (limite di ${maxAttempts} tentativi raggiunto)`,
    verificationLog,
  });

  return {
    finalAnswer: currentDraft,
    approved: false,
    attemptsUsed: maxAttempts,
    verificationLog,
  };
}
