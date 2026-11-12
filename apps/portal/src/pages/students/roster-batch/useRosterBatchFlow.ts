/**
 * Feature 96 roster batch — validate → commit → review flow (US-96.1).
 *
 * - Validate (FR-004) sends the draft once per intent; a lost answer is
 *   retried with the SAME intent so the server replays the stored batch.
 * - Commit drives the chunked backend (<= 100 items per call) until the batch
 *   is terminal. Each call's Idempotency-Key is bound to its progress point;
 *   committed items are never re-applied by the server.
 * - A lost answer during commit is shown as "status unknown" with Resume; a
 *   reload offers Resume for the same batch id + intent id.
 * - Nothing is queued locally; offline means nothing is sent (LB-18).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  cancelLearnerBatch,
  commitLearnerBatch,
  createLearnerBatch,
  getLearnerBatch,
  learnerBatchCommitKey,
  type LearnerBatchSummary,
  type RosterCohortOption,
} from '@/lib/api/learner-batches';
import {
  classifyLearnerBatchError,
  clearLearnerBatchResume,
  isDeniedError,
  LearnerBatchIntentMemo,
  loadLearnerBatchResume,
  saveLearnerBatchResume,
  type LearnerBatchError,
} from './roster-batch-session';
import { rosterDraftDigest, toLearnerBatchInput, type RosterDraftRow } from './roster-batch-model';

export type RosterBatchPhase = 'idle' | 'restoring' | 'validating' | 'committing' | 'paused' | 'unknown';

const IDEMPOTENCY_MISMATCH = 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST';
const MAX_IDLE_ROUNDS = 5;
const BACKOFF_MS = [500, 1000, 2000, 4000, 8000];

export function isCommittableState(state: string | undefined): boolean {
  return state === 'validated' || state === 'processing';
}

function terminalCount(summary: LearnerBatchSummary): number {
  return summary.total_items - summary.counts.pending;
}

function progressed(before: LearnerBatchSummary, after: LearnerBatchSummary): boolean {
  return (
    after.state !== before.state ||
    after.next_item_index !== before.next_item_index ||
    terminalCount(after) !== terminalCount(before)
  );
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export interface RosterBatchFlow {
  phase: RosterBatchPhase;
  summary: LearnerBatchSummary | null;
  error: LearnerBatchError | null;
  denied: boolean;
  resumeOffered: boolean;
  /** Rows as submitted, by item index (in this tab only; lost on reload). */
  submittedRows: RosterDraftRow[];
  validate: (rows: RosterDraftRow[], periodId: string, cohorts: RosterCohortOption[]) => Promise<void>;
  commit: () => Promise<void>;
  cancel: () => Promise<void>;
  refresh: () => Promise<void>;
  startNew: () => void;
}

export function useRosterBatchFlow(organizationId: string | null, online: boolean): RosterBatchFlow {
  const [phase, setPhase] = useState<RosterBatchPhase>('restoring');
  const [summary, setSummary] = useState<LearnerBatchSummary | null>(null);
  const [error, setError] = useState<LearnerBatchError | null>(null);
  const [denied, setDenied] = useState(false);
  const [resumeOffered, setResumeOffered] = useState(false);
  const [submittedRows, setSubmittedRows] = useState<RosterDraftRow[]>([]);
  const intentRef = useRef<string | null>(null);
  const memo = useRef(new LearnerBatchIntentMemo());
  const running = useRef(false);
  /** Bumped by cancel/startNew so a late chunk answer cannot overwrite them. */
  const runToken = useRef(0);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      running.current = false;
    };
  }, []);

  /** A lost commit answer is "status unknown" (Resume), never a failure claim. */
  const fail = useCallback((raw: unknown, during: 'commit' | 'other' = 'other') => {
    const err = classifyLearnerBatchError(raw);
    if (!mounted.current) return;
    if (isDeniedError(err)) setDenied(true);
    else if (!(err.transport && during === 'commit')) setError(err);
    setPhase(err.transport && during === 'commit' ? 'unknown' : 'idle');
  }, []);

  // Resume after reload: same batch id + same intent id, ids only.
  useEffect(() => {
    const pointer = loadLearnerBatchResume(organizationId);
    if (!pointer) {
      setPhase('idle');
      return;
    }
    let active = true;
    getLearnerBatch(pointer.batchId)
      .then((stored) => {
        if (!active) return;
        intentRef.current = pointer.intentId;
        setSummary(stored);
        setResumeOffered(isCommittableState(stored.state));
        setPhase('idle');
      })
      .catch((raw) => {
        if (!active) return;
        const err = classifyLearnerBatchError(raw);
        if (err.status === 404) clearLearnerBatchResume();
        if (isDeniedError(err)) setDenied(true);
        else if (err.status !== 404) setError(err);
        setPhase('idle');
      });
    return () => {
      active = false;
    };
  }, [organizationId]);

  const runCommit = useCallback(async (start: LearnerBatchSummary) => {
    const intentId = intentRef.current;
    if (!intentId || running.current) return;
    running.current = true;
    const token = ++runToken.current;
    const stale = () => !mounted.current || token !== runToken.current;
    setResumeOffered(false);
    setError(null);
    setPhase('committing');
    let current = start;
    let generation = 0;
    let idle = 0;
    try {
      while (!stale() && isCommittableState(current.state)) {
        if (!navigator.onLine) {
          setPhase('paused');
          return;
        }
        let next: LearnerBatchSummary;
        try {
          const key = learnerBatchCommitKey(intentId, current.next_item_index, generation);
          next = await commitLearnerBatch(current.batch_id, intentId, key);
        } catch (raw) {
          const err = classifyLearnerBatchError(raw);
          if (stale()) return;
          if (err.transport || isDeniedError(err) || err.code === IDEMPOTENCY_MISMATCH || err.status !== 409) {
            fail(raw, 'commit');
            return;
          }
          // 409: another worker holds the lease, or the batch finished/cancelled.
          next = await getLearnerBatch(current.batch_id);
        }
        if (stale()) return;
        const moved = progressed(current, next);
        current = next;
        setSummary(next);
        if (moved) {
          idle = 0;
          continue;
        }
        generation += 1;
        idle += 1;
        if (idle >= MAX_IDLE_ROUNDS) {
          setPhase('paused');
          return;
        }
        await sleep(BACKOFF_MS[Math.min(idle - 1, BACKOFF_MS.length - 1)]);
      }
      if (!stale()) setPhase(isCommittableState(current.state) ? 'paused' : 'idle');
    } catch (raw) {
      if (!stale()) fail(raw, 'commit');
    } finally {
      if (token === runToken.current) running.current = false;
    }
  }, [fail]);

  const validate = useCallback(
    async (rows: RosterDraftRow[], periodId: string, cohorts: RosterCohortOption[]) => {
      if (!organizationId || !online) return;
      const intentId = memo.current.intentFor(rosterDraftDigest(organizationId, periodId, rows));
      setError(null);
      setPhase('validating');
      try {
        const created = await createLearnerBatch(toLearnerBatchInput(intentId, organizationId, periodId, rows, cohorts));
        if (!mounted.current) return;
        intentRef.current = intentId;
        setSubmittedRows(rows);
        setSummary(created);
        saveLearnerBatchResume({ batchId: created.batch_id, intentId, organizationId });
        setPhase('idle');
      } catch (raw) {
        fail(raw);
      }
    },
    [fail, online, organizationId],
  );

  const commit = useCallback(async () => {
    if (!summary || !online) return;
    await runCommit(summary);
  }, [online, runCommit, summary]);

  /** Re-read the stored state (after "status unknown"), then continue if needed. */
  const refresh = useCallback(async () => {
    if (!summary || !online) return;
    setError(null);
    try {
      const fresh = await getLearnerBatch(summary.batch_id);
      if (!mounted.current) return;
      setSummary(fresh);
      if (isCommittableState(fresh.state)) await runCommit(fresh);
      else setPhase('idle');
    } catch (raw) {
      fail(raw);
    }
  }, [fail, online, runCommit, summary]);

  const cancel = useCallback(async () => {
    const intentId = intentRef.current;
    if (!summary || !intentId || !online) return;
    runToken.current += 1;
    running.current = false;
    try {
      const stopped = await cancelLearnerBatch(summary.batch_id, intentId);
      if (!mounted.current) return;
      setSummary(stopped);
      setResumeOffered(false);
      setPhase('idle');
    } catch (raw) {
      fail(raw);
    }
  }, [fail, online, summary]);

  const startNew = useCallback(() => {
    runToken.current += 1;
    running.current = false;
    clearLearnerBatchResume();
    memo.current.reset();
    intentRef.current = null;
    setSummary(null);
    setSubmittedRows([]);
    setError(null);
    setResumeOffered(false);
    setPhase('idle');
  }, []);

  return { phase, summary, error, denied, resumeOffered, submittedRows, validate, commit, cancel, refresh, startNew };
}
