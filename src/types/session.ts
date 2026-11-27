import type {
  AuditMode,
  PipelinePhase,
  ReviewResult,
  SourceAiId,
  VerificationLogEntry,
} from '../lib/pipeline';

export interface ProviderInfo {
  id: Exclude<SourceAiId, 'other'>;
  name: string;
  vendor: string;
  model: string;
  envVar: string;
  connected: boolean;
}

export interface VerificationSession {
  id: string;
  mode: AuditMode;
  sourceAi: SourceAiId;
  prompt: string;
  externalResponse?: string;
  createdAt: string;
  phase: PipelinePhase;
  statusMessage: string;
  attempt: number;
  maxAttempts: number;
  finalAnswer: string;
  approved: boolean | null;
  verificationLog: VerificationLogEntry[];
  latestReview?: ReviewResult;
  errorMessage?: string;
}

const STORAGE_KEY = 'criterio_sessions_v2';

export function loadSavedSessions(): VerificationSession[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSessions(sessions: VerificationSession[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions.slice(0, 25)));
  } catch {
    // Ignore storage quota errors
  }
}
