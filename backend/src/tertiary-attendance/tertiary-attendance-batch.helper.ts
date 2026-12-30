import { ErrorCode } from '../common/errors/error-codes';

/**
 * FR-008 / US-85.4: session-batch publication is an idempotent draft-then-publish
 * operation for one exact offering, period and timetable version. Replay after response
 * loss returns the original committed identity; a changed timetable returns an explicit
 * version conflict; only the current published version is visible; a failed supersession
 * keeps the live version; a successful one retains the prior publication.
 */
export interface BatchRequest {
  idempotencyKey: string;
  offeringId: string;
  periodId: string;
  timetableVersion: number;
  payloadDigest: string;
}

export interface CommittedBatch extends BatchRequest {
  batchId: string;
}

/** Same literal the shared IdempotencyInterceptor answers with. */
export const IDEMPOTENCY_REUSE_CODE =
  'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST';

export type BatchOutcome =
  | { kind: 'create'; code: null }
  | { kind: 'replay'; code: null; batchId: string }
  | { kind: 'idempotency_conflict'; code: typeof IDEMPOTENCY_REUSE_CODE }
  | { kind: 'version_conflict'; code: ErrorCode };

export function batchPublicationOutcome(
  request: BatchRequest,
  existing: CommittedBatch | null,
  currentTimetableVersion: number,
): BatchOutcome {
  if (existing && existing.idempotencyKey === request.idempotencyKey) {
    const same =
      existing.payloadDigest === request.payloadDigest &&
      existing.offeringId === request.offeringId &&
      existing.periodId === request.periodId &&
      existing.timetableVersion === request.timetableVersion;
    return same
      ? { kind: 'replay', code: null, batchId: existing.batchId }
      : { kind: 'idempotency_conflict', code: IDEMPOTENCY_REUSE_CODE };
  }
  if (request.timetableVersion !== currentTimetableVersion) {
    return {
      kind: 'version_conflict',
      code: ErrorCode.TERTIARY_ATTENDANCE_VERSION_CONFLICT,
    };
  }
  return { kind: 'create', code: null };
}

export interface PublicationVersion {
  batchId: string;
  version: number;
  status: 'published' | 'superseded';
  deliveryByRecipient: Readonly<
    Record<string, 'pending' | 'delivered' | 'failed'>
  >;
}

/** Only the highest published version is visible. */
export function visiblePublication(
  versions: readonly PublicationVersion[],
): PublicationVersion | null {
  const live = versions.filter((v) => v.status === 'published');
  return live.reduce<PublicationVersion | null>(
    (a, v) => (a === null || v.version > a.version ? v : a),
    null,
  );
}

/**
 * Replace the live publication. When `succeeded` is false the live version is
 * preserved untouched; on success the prior one is retained as superseded with its
 * independent recipient-delivery states unchanged.
 */
export function supersedePublication(
  versions: readonly PublicationVersion[],
  next: PublicationVersion,
  succeeded: boolean,
): PublicationVersion[] {
  if (!succeeded) return [...versions];
  return [
    ...versions.map((v) =>
      v.status === 'published' ? { ...v, status: 'superseded' as const } : v,
    ),
    { ...next, status: 'published' },
  ];
}
