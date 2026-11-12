/**
 * Feature 64 (LMS assignment journey) staff hooks: publish, delivery state, versioned
 * results, extensions and typed lateness review (US-64.1, US-64.3, US-64.4).
 *
 * Every call goes through the NestJS backend via `backendApi`; nothing touches Supabase.
 * Every mutation sends an `Idempotency-Key` header AND a body `intent_id` with the same
 * value, generated once per user intent (see `useJourneyIntent`) and reused on retry, so a
 * lost response can never duplicate a publication or a result. The portal journey is
 * online-only (FR-015, LB-18): a mutation attempted offline throws before any request and
 * saves nothing, and React Query never replays a mutation on its own (`retry: false`).
 */
import { useCallback, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/api/backendApi';
import type { JourneyDeliveryRetry, JourneyGraderAttempt } from './lmsAssignmentJourneyGrader.types';

export type { JourneyDeliveryRetry, JourneyGraderAttempt };

// TODO(feature-64): replace these local wire types with the generated
// @brightpath/shared types after `swagger:export` regenerates backend/openapi.json.
// They mirror backend/src/assignments/dto/lms-assignment-journey.dto.ts and the
// journey service response bodies field for field.
export interface JourneyPage<T> { data: T[]; nextCursor: string | null; }
export interface JourneyPublishRequest { intent_id: string; version: number; }
export interface JourneyPublication { publicationId: string; version: number; audienceCount: number; }
export type JourneyDeliveryState = 'PENDING' | 'PROVIDER_ACCEPTED' | 'DELIVERED' | 'FAILED' | 'INDETERMINATE';
export interface JourneyDelivery {
  deliveryId: string;
  recipientRef: string;
  channel: string;
  state: JourneyDeliveryState | string;
  updatedAt: string;
  /** Backend-reported: true only when this effect may be re-armed (never a republish). */
  retryAvailable: boolean;
}
export type JourneyResultAction = 'SAVE' | 'RETURN' | 'PUBLISH';
export interface JourneyRecordResultRequest {
  intent_id: string;
  /** Exact decimal string, at most 2 places (never a float). */
  score: string;
  feedback?: string;
  action: JourneyResultAction;
  baseResultVersion: number;
}
export type JourneyResultState = 'DRAFT' | 'RETURNED' | 'PUBLISHED' | 'SUPERSEDED';
export interface JourneyResultReceipt { resultId: string; resultVersion: number; state: JourneyResultState | string; }
export interface JourneyResultVersion {
  resultId: string;
  resultVersion: number;
  score: string;
  feedback: string | null;
  state: JourneyResultState | string;
  supersedesId: string | null;
  /** Provider/in-app delivery state; never a read signal (FR-010). */
  deliveryState: JourneyDeliveryState | string;
  /** Learner read instant when the backend projects it; separate from delivery. */
  readAt?: string | null;
  createdAt: string;
}
export interface JourneyExtensionRequest { intent_id: string; studentRef: string; dueInstant: string; reasonCode: string; }
export interface JourneyExtension { extensionId: string; version: number; dueAt: string; }
export type JourneyReviewOutcome = 'ACCEPT' | 'ACCEPT_WITH_EXTENSION' | 'APPLY_POLICY' | 'REFER';
export interface JourneyLatenessReviewRequest {
  intent_id: string;
  outcome: JourneyReviewOutcome;
  reasonCode: string;
  factVersion: number;
}
export interface JourneyLatenessFact {
  factVersion: number;
  classification: string;
  reviewState: string;
  reviewOutcome: string | null;
}
/** Outcome of a mutation: a replay of the same intent answers 200 with the same body. */
export interface JourneyOutcome<T> { body: T; replayed: boolean; }

// ---- Error discrimination (by response `code`, never by HTTP status) ----

export const JOURNEY_DISABLED_CODES: readonly string[] = [
  'RELEASE_AUTHORITY_UNAVAILABLE',
  'RELEASE.OPERATION.DISABLED',
  'RELEASE.AUTHORITY.UNAVAILABLE',
];

export type JourneyErrorKind =
  | 'offline' | 'disabled' | 'denied' | 'notFound' | 'staleVersion' | 'audienceEmpty'
  | 'scoreOutOfRange' | 'staleBase' | 'policyRequired' | 'intentReused' | 'rateLimited'
  | 'validation' | 'notRetryable' | 'unknown';

const CODE_KIND: Record<string, JourneyErrorKind> = {
  'LMS.ASSIGNMENT.CAPABILITY_REQUIRED': 'denied',
  'LMS.ASSIGNMENT.NOT_FOUND': 'notFound',
  'LMS.ASSIGNMENT.STALE_VERSION': 'staleVersion',
  'LMS.ASSIGNMENT.AUDIENCE_EMPTY': 'audienceEmpty',
  'LMS.ASSIGNMENT.SCORE_OUT_OF_RANGE': 'scoreOutOfRange',
  'LMS.ASSIGNMENT.STALE_BASE_RESULT': 'staleBase',
  'LMS.ASSIGNMENT.POLICY_REQUIRED': 'policyRequired',
  'LMS.ASSIGNMENT.REVIEW_NOT_OPEN': 'policyRequired',
  'LMS.ASSIGNMENT.INTENT_REUSED_WITH_DIFFERENT_REQUEST': 'intentReused',
  'LMS.ASSIGNMENT.DELIVERY_DISPATCH_DISABLED': 'disabled',
  'LMS.ASSIGNMENT.DELIVERY_NOT_RETRYABLE': 'notRetryable',
  'AUTH.RATE_LIMITED': 'rateLimited',
  'VALIDATION.FIELD_REQUIRED': 'validation',
  'VALIDATION.FIELD_INVALID': 'validation',
};

/** Thrown before any request when the browser is offline: nothing is sent or queued. */
export class JourneyOfflineError extends Error {
  readonly code = 'CLIENT.OFFLINE';
  constructor() { super('You are offline. Nothing was saved.'); this.name = 'JourneyOfflineError'; }
}

interface WireError { response?: { data?: unknown }; code?: string; }

/** The canonical envelope is `{ error: { code } }`; older shapes carry a top-level `code`. */
export function journeyErrorCode(error: unknown): string | null {
  if (error instanceof JourneyOfflineError) return error.code;
  const data = (error as WireError | null)?.response?.data;
  if (typeof data !== 'object' || data === null) return null;
  const envelope = (data as { error?: unknown }).error;
  if (typeof envelope === 'object' && envelope !== null) {
    const code = (envelope as { code?: unknown }).code;
    if (typeof code === 'string') return code;
  }
  const flat = (data as { code?: unknown }).code;
  return typeof flat === 'string' ? flat : null;
}

export function classifyJourneyError(error: unknown): JourneyErrorKind {
  if (error instanceof JourneyOfflineError) return 'offline';
  const code = journeyErrorCode(error);
  if (code && JOURNEY_DISABLED_CODES.includes(code)) return 'disabled';
  if (code && CODE_KIND[code]) return CODE_KIND[code];
  const wire = error as WireError | null;
  // No response at all and a transport error: the request never reached the server.
  if (!code && !wire?.response && wire?.code === 'ERR_NETWORK') return 'offline';
  return 'unknown';
}

function assertOnline(): void {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new JourneyOfflineError();
}

function newIntentId(): string {
  return crypto.randomUUID();
}

/**
 * One intent id per semantic user intent. The same key (same assignment+version, or same
 * attempt+score+feedback+action+base) always yields the same id, so a retry after a lost
 * response replays instead of duplicating; a changed input is a new intent.
 */
export function useJourneyIntent() {
  const intents = useRef(new Map<string, string>());
  return useCallback((semanticKey: string): string => {
    let id = intents.current.get(semanticKey);
    if (!id) {
      id = newIntentId();
      intents.current.set(semanticKey, id);
    }
    return id;
  }, []);
}

async function journeyPost<TReq extends { intent_id: string }, TRes>(
  path: string,
  body: TReq,
): Promise<JourneyOutcome<TRes>> {
  assertOnline();
  const response = await backendApi.post<TRes>(path, body, {
    headers: { 'Idempotency-Key': body.intent_id },
  });
  return { body: response.data, replayed: response.status === 200 };
}

async function journeyGet<T>(path: string, params: Record<string, string | number | undefined>): Promise<T> {
  assertOnline();
  const { data } = await backendApi.get<T>(path, { params });
  return data;
}

export const journeyKeys = {
  all: ['lms-assignment-journey'] as const,
  deliveries: (assignmentId: string, publicationId: string, cursor?: string) =>
    [...journeyKeys.all, 'deliveries', assignmentId, publicationId, cursor ?? null] as const,
  results: (attemptId: string) => [...journeyKeys.all, 'results', attemptId] as const,
  attempts: (assignmentId: string, cursor?: string) =>
    [...journeyKeys.all, 'attempts', assignmentId, cursor ?? null] as const,
};

const PAGE_LIMIT = 25;

// ---- US-64.1: publish + delivery state ----

export function usePublishAssignmentVersion(assignmentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    retry: false,
    mutationFn: (input: JourneyPublishRequest) =>
      journeyPost<JourneyPublishRequest, JourneyPublication>(
        `/assignments/${encodeURIComponent(assignmentId)}/publications`,
        input,
      ),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: journeyKeys.all }); },
  });
}

export function useAssignmentDeliveries(assignmentId: string, publicationId: string | null, cursor?: string) {
  return useQuery({
    queryKey: journeyKeys.deliveries(assignmentId, publicationId ?? '', cursor),
    enabled: Boolean(assignmentId && publicationId),
    retry: false,
    queryFn: () =>
      journeyGet<JourneyPage<JourneyDelivery>>(
        `/assignments/${encodeURIComponent(assignmentId)}/publications/${encodeURIComponent(publicationId ?? '')}/deliveries`,
        { limit: PAGE_LIMIT, cursor },
      ),
  });
}

/** FR-003: re-arm one unfinished delivery under its existing effect key; never republishes. */
export function useRetryDelivery(assignmentId: string, publicationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    retry: false,
    mutationFn: ({ deliveryId, intent_id }: { deliveryId: string; intent_id: string }) =>
      journeyPost<{ intent_id: string }, JourneyDeliveryRetry>(
        `/assignments/${encodeURIComponent(assignmentId)}/publications/${encodeURIComponent(publicationId)}/deliveries/${encodeURIComponent(deliveryId)}/retry`,
        { intent_id },
      ),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: journeyKeys.all }); },
  });
}

// ---- US-64.3 / FR-008: grader attempt list + versioned results ----

export function useJourneyAttempts(assignmentId: string, cursor?: string) {
  return useQuery({
    queryKey: journeyKeys.attempts(assignmentId, cursor),
    enabled: Boolean(assignmentId),
    retry: false,
    queryFn: () =>
      journeyGet<JourneyPage<JourneyGraderAttempt>>(
        `/assignments/${encodeURIComponent(assignmentId)}/attempts`,
        { limit: PAGE_LIMIT, cursor },
      ),
  });
}

export function useRecordAssignmentResult(attemptId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    retry: false,
    mutationFn: (input: JourneyRecordResultRequest) =>
      journeyPost<JourneyRecordResultRequest, JourneyResultReceipt>(
        `/assignments/submissions/${encodeURIComponent(attemptId)}/results`,
        input,
      ),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: journeyKeys.results(attemptId) }); },
  });
}

export function useAssignmentResultHistory(attemptId: string | null, enabled = true) {
  return useQuery({
    queryKey: journeyKeys.results(attemptId ?? ''),
    enabled: Boolean(attemptId) && enabled,
    retry: false,
    queryFn: () =>
      journeyGet<JourneyPage<JourneyResultVersion>>(
        `/assignments/submissions/${encodeURIComponent(attemptId ?? '')}/results`,
        { limit: 100 },
      ),
  });
}

// ---- US-64.4 hooks (staff): extension fact + typed lateness review ----

export function useGrantAssignmentExtension(assignmentId: string) {
  return useMutation({
    retry: false,
    mutationFn: (input: JourneyExtensionRequest) =>
      journeyPost<JourneyExtensionRequest, JourneyExtension>(
        `/assignments/${encodeURIComponent(assignmentId)}/extensions`,
        input,
      ),
  });
}

export function useReviewAssignmentLateness(attemptId: string) {
  return useMutation({
    retry: false,
    mutationFn: (input: JourneyLatenessReviewRequest) =>
      journeyPost<JourneyLatenessReviewRequest, JourneyLatenessFact>(
        `/assignments/lateness/${encodeURIComponent(attemptId)}/review`,
        input,
      ),
  });
}
