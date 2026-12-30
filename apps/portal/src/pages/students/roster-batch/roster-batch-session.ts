/**
 * Feature 96 roster batch — client session helpers.
 *
 * - Resume pointer: only the batch id, its intent id and the school id are kept
 *   in sessionStorage so a reload can resume the SAME batch with the SAME
 *   intent (FR-004). No learner name, number or row is ever stored locally:
 *   the profile is online-only and has no local queue (LB-18).
 * - Error classification: clients discriminate by the stable `code`, never by
 *   HTTP status alone; "no HTTP answer" means the outcome is unknown.
 */
import { newLearnerBatchIntentId } from '@/lib/api/learner-batches';
import { browserStore } from '@/lib/auth/durable-auth-storage';

export interface LearnerBatchResumePointer {
  batchId: string;
  intentId: string;
  organizationId: string;
}

export function saveLearnerBatchResume(pointer: LearnerBatchResumePointer): void {
  try {
    browserStore.setItem('rosterBatchResume', JSON.stringify(pointer));
  } catch {
    // Storage unavailable: resume after reload is simply not offered.
  }
}

export function loadLearnerBatchResume(
  organizationId: string | null
): LearnerBatchResumePointer | null {
  if (!organizationId) return null;
  try {
    const raw = browserStore.getItem('rosterBatchResume');
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LearnerBatchResumePointer>;
    if (
      typeof parsed.batchId !== 'string' ||
      typeof parsed.intentId !== 'string' ||
      parsed.organizationId !== organizationId
    ) {
      return null;
    }
    return { batchId: parsed.batchId, intentId: parsed.intentId, organizationId };
  } catch {
    return null;
  }
}

export function clearLearnerBatchResume(): void {
  try {
    browserStore.removeItem('rosterBatchResume');
  } catch {
    // nothing to clear
  }
}

export interface LearnerBatchError {
  code: string | null;
  status: number | null;
  /** True when no HTTP answer arrived: the outcome of a mutation is unknown. */
  transport: boolean;
}

export function classifyLearnerBatchError(error: unknown): LearnerBatchError {
  const response = (error as { response?: { status?: number; data?: unknown } } | null)?.response;
  if (!response) return { code: null, status: null, transport: true };
  const body = response.data as { code?: unknown; error?: { code?: unknown } } | undefined;
  const raw = body?.error?.code ?? body?.code;
  return {
    code: typeof raw === 'string' ? raw : null,
    status: typeof response.status === 'number' ? response.status : null,
    transport: false,
  };
}

export function isDeniedError(error: LearnerBatchError): boolean {
  return error.status === 403 || error.status === 401;
}

/**
 * One intent per draft content (FR-004): the same rows re-validated after a
 * lost response reuse the intent (the server replays its stored batch), while
 * edited rows get a new intent (a new batch, never a fingerprint mismatch).
 */
export class LearnerBatchIntentMemo {
  private digest: string | null = null;
  private intentId: string | null = null;

  intentFor(draftDigest: string): string {
    if (this.intentId && this.digest === draftDigest) return this.intentId;
    this.digest = draftDigest;
    this.intentId = newLearnerBatchIntentId();
    return this.intentId;
  }

  reset(): void {
    this.digest = null;
    this.intentId = null;
  }
}
