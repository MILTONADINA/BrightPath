/**
 * Feature 64 US-64.4 (staff): lateness facts, typed lateness review and extension grants.
 *
 * Lateness is a versioned FACT recorded by the server beside an attempt; it never changes a
 * mark and this surface never shows a penalty or a misconduct label (FR-011, FR-012, SC-005).
 * Every call goes through the NestJS backend via `backendApi`. Every mutation sends the
 * `Idempotency-Key` header AND a body `intent_id` with the same value, generated once per
 * semantic intent (see `useJourneyIntent`) and reused on retry. The journey is online-only
 * (LB-18): offline throws before any request and nothing is queued (`retry: false`).
 *
 * The main journey hook file is at its line cap, so the US-64.4 reads and the invalidating
 * mutations live here.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/api/backendApi';
import {
  JourneyOfflineError,
  journeyKeys,
  type JourneyExtension,
  type JourneyExtensionRequest,
  type JourneyLatenessFact,
  type JourneyLatenessReviewRequest,
  type JourneyOutcome,
  type JourneyPage,
  type JourneyReviewOutcome,
} from './useLmsAssignmentJourney';

export type { JourneyExtension, JourneyExtensionRequest, JourneyLatenessFact, JourneyReviewOutcome };

// TODO(feature-64): replace with the generated @brightpath/shared type after the backend
// read route below is added and `swagger:export` regenerates backend/openapi.json. Mirrors
// the `assignment_lateness_facts` columns (receipt_at, school_local_receipt, version_id,
// extension_version, classification, review_state, review_outcome, reason_code, created_at).
export type JourneyLatenessClassification = 'ON_TIME' | 'LATE' | 'WITHIN_EXTENSION' | 'REVIEW_REQUIRED';
export type JourneyLatenessReviewState = 'NONE' | 'OPEN' | 'REVIEWED';

export interface JourneyLatenessFactVersion {
  factVersion: number;
  /** Authoritative server receipt instant (ISO 8601). Client clocks are never used. */
  receiptAt: string;
  /** Server-rendered school-local receipt, e.g. `2026-11-10T14:05:09 Africa/Nairobi`. */
  schoolLocalReceipt: string;
  /** Assignment version the attempt answered. */
  versionId: string;
  versionNo: number | null;
  /** Extension/accommodation version in force at receipt; null when none applied. */
  extensionVersion: number | null;
  classification: JourneyLatenessClassification | string;
  reviewState: JourneyLatenessReviewState | string;
  reviewOutcome: JourneyReviewOutcome | string | null;
  reasonCode: string | null;
  /** When this fact version was recorded. Earlier versions are retained, never edited. */
  recordedAt: string;
}

/** Backend `@Matches(/^[A-Z][A-Z0-9_]{1,63}$/)` on every reasonCode (extension and review). */
export const REASON_CODE_PATTERN = /^[A-Z][A-Z0-9_]{1,63}$/;

export const latenessKeys = {
  all: [...journeyKeys.all, 'lateness'] as const,
  facts: (attemptId: string) => [...journeyKeys.all, 'lateness', 'facts', attemptId] as const,
};

function assertOnline(): void {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new JourneyOfflineError();
}

async function post<TReq extends { intent_id: string }, TRes>(path: string, body: TReq): Promise<JourneyOutcome<TRes>> {
  assertOnline();
  const response = await backendApi.post<TRes>(path, body, { headers: { 'Idempotency-Key': body.intent_id } });
  // A replay of the same intent answers 200 with the same body; a first write answers 201.
  return { body: response.data, replayed: response.status === 200 };
}

/**
 * Every fact version for one attempt, newest first, with originals retained (bounded: an
 * attempt carries few fact versions; the page is capped at 100 like every journey list).
 * Route: GET /assignments/lateness/:attemptId/facts (backend addition recorded in wiring.md;
 * until it is admitted the page shows the disabled/not-found state, never invented facts).
 */
export function useLatenessFacts(attemptId: string | null, enabled = true) {
  return useQuery({
    queryKey: latenessKeys.facts(attemptId ?? ''),
    enabled: Boolean(attemptId) && enabled,
    retry: false,
    queryFn: async () => {
      assertOnline();
      const { data } = await backendApi.get<JourneyPage<JourneyLatenessFactVersion>>(
        `/assignments/lateness/${encodeURIComponent(attemptId ?? '')}/facts`,
        { params: { limit: 100 } },
      );
      return data;
    },
  });
}

/** Newest first regardless of server order; the highest factVersion is the one in force. */
export function sortFactsNewestFirst(facts: readonly JourneyLatenessFactVersion[]): JourneyLatenessFactVersion[] {
  return [...facts].sort((a, b) => b.factVersion - a.factVersion);
}

/**
 * POST /assignments/lateness/:attemptId/review — a typed outcome appends a new fact version
 * and keeps the original. APPLY_POLICY is refused by the server while no approved effective
 * policy exists (LMS.ASSIGNMENT.POLICY_REQUIRED); the client never pre-empts or fakes it.
 */
export function useLatenessReview(attemptId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    retry: false,
    mutationFn: (input: JourneyLatenessReviewRequest) =>
      post<JourneyLatenessReviewRequest, JourneyLatenessFact>(
        `/assignments/lateness/${encodeURIComponent(attemptId)}/review`,
        input,
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: latenessKeys.facts(attemptId) });
      void queryClient.invalidateQueries({ queryKey: [...journeyKeys.all, 'attempts'] });
    },
  });
}

/**
 * POST /assignments/:id/extensions — grants an append-only extension/accommodation fact for
 * one learner (by opaque studentRef). Re-derivation of an already-recorded lateness fact is
 * the server's job; the original fact stays.
 */
export function useExtensionGrant(assignmentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    retry: false,
    mutationFn: (input: JourneyExtensionRequest) =>
      post<JourneyExtensionRequest, JourneyExtension>(
        `/assignments/${encodeURIComponent(assignmentId)}/extensions`,
        input,
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: latenessKeys.all });
      void queryClient.invalidateQueries({ queryKey: [...journeyKeys.all, 'attempts'] });
    },
  });
}
