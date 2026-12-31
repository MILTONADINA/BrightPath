import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type {
  CommittedBatch,
  PublicationVersion,
} from './tertiary-attendance-batch.helper';
import type {
  CaptureTimeRecord,
  RemarkApproval,
} from './tertiary-attendance-capture-time.helper';
import type {
  SessionTransitionPolicy,
  SessionVersion,
} from './tertiary-attendance-lifecycle.helper';
import type {
  NfcBatch,
  NfcContext,
  NfcReader,
} from './tertiary-attendance-nfc.helper';
import type {
  QrChallenge,
  QrLearnerContext,
} from './tertiary-attendance-qr.helper';
import type {
  CourseSessionVersion,
  OfferingFacts,
  StaffAssignmentFacts,
} from './tertiary-attendance-session-version.helper';
import type { AggregateState } from './tertiary-attendance-signal-decision.helper';
import type {
  AttendancePolicyVersion,
  LearnerRegistration,
  ScheduledItem,
} from './tertiary-attendance-unit-policy.helper';

/**
 * Persistence port for tertiary course attendance (features/feature-85).
 *
 * The owner decided a separate course aggregate (feature 85 and the draft
 * aggregate ADR). PrismaTertiaryAttendanceStore implements this port and is
 * bound in development and test runtimes; a release runtime is bound to
 * DisabledTertiaryAttendanceStore, which refuses every call. Binding grants no
 * release admission or capability.
 *
 * Contract for any future adapter (Prisma bypasses RLS):
 *  - every method takes the ADR-006 scope (tenantId AND leaf organizationId)
 *    plus the resource id, and EVERY query predicates both scope columns and
 *    the resource id; a resource outside the scope is indistinguishable from
 *    a missing one (null), never a different error;
 *  - every write runs in one transaction with its audit row (ids only);
 *  - lists are bounded by the caller-supplied limit (<= 100) and keyset cursor;
 *  - writes are append-only where the helper says so (session versions,
 *    publications, signals); nothing cascades from learner or lecturer to
 *    evidence.
 */
export interface TertiaryAttendanceScope {
  readonly tenantId: string;
  /** ADR-006 school leaf (organizations.id of type school). */
  readonly organizationId: string;
}

export interface TertiaryAttendancePage {
  readonly after?: string;
  /** Already bounded to 1..100 by the caller. */
  readonly limit: number;
}

/** One session of a batch, with the stable staff-assignment reference. */
export interface TertiaryAttendanceDraftSession {
  readonly sessionKind: string;
  readonly staffAssignmentId: string;
  readonly version: CourseSessionVersion;
}

export interface TertiaryAttendanceBatchDraft {
  readonly idempotencyKey: string;
  readonly intentId: string;
  readonly payloadDigest: string;
  readonly offeringId: string;
  readonly periodId: string;
  readonly timetableVersion: number;
  readonly createdBy: string;
  readonly sessions: readonly TertiaryAttendanceDraftSession[];
}

export interface TertiaryAttendanceStoredBatch extends CommittedBatch {
  readonly status: 'draft' | 'published';
  readonly sessions: readonly TertiaryAttendanceDraftSession[];
}

export interface TertiaryAttendancePublicationCommit {
  readonly idempotencyKey: string;
  readonly intentId: string;
  readonly payloadDigest: string;
  /** Acting publisher, retained separately from the staff assignment (FR-004). */
  readonly publisherId: string;
  /** Full lineage to persist, computed by supersedePublication. */
  readonly versions: readonly PublicationVersion[];
  /**
   * Live version the lineage was computed against. The adapter must
   * compare-and-set on it so a failed or raced supersession leaves the live
   * publication untouched (FR-008).
   */
  readonly expectedLiveVersion: number | null;
}

export interface TertiaryAttendancePublishedSessionRow {
  readonly sessionId: string;
  readonly batchId: string;
  readonly publicationVersion: number;
  readonly state: string;
  readonly version: CourseSessionVersion;
  /** Publication lineage for the row's offering/period; visibility is derived. */
  readonly publications: readonly PublicationVersion[];
}

export interface TertiaryAttendanceSessionListQuery extends TertiaryAttendancePage {
  readonly offeringId?: string;
}

export interface TertiaryAttendanceKeysetPage<T> {
  readonly items: readonly T[];
  readonly nextCursor: string | null;
}

/** Roster source: only learners currently registered for THIS session's kind. */
export interface TertiaryAttendanceRosterSource {
  readonly sessionId: string;
  readonly sessionKind: string;
  readonly rosterVersion: number;
  readonly policy: AttendancePolicyVersion | null;
  readonly scheduled: readonly ScheduledItem[];
  readonly registrations: readonly LearnerRegistration[];
  readonly nextCursor: string | null;
}

export interface TertiaryAttendanceSignalWrite {
  readonly intentId: string;
  readonly idempotencyKey: string;
  /** Server-derived principal that submitted the evidence. */
  readonly submittedBy: string;
  readonly method: 'manual' | 'qr' | 'nfc' | 'biometric';
  readonly learnerId: string;
  readonly outcome: 'accepted_as_evidence' | 'rejected' | 'quarantined';
  readonly riskFlags: readonly string[];
  readonly claimedCapturedAtIso: string;
  readonly sourceId: string | null;
}

/** Server-derived provenance of a deliberate decision (FR-006, FR-007). */
export interface TertiaryAttendanceDecisionProvenance {
  readonly actorId: string;
  readonly captureTime: CaptureTimeRecord;
}

/** Identity of one reader batch submission (FR-012). */
export interface TertiaryAttendanceBatchProvenance {
  readonly intentId: string;
  readonly idempotencyKey: string;
  readonly submittedBy: string;
}

export interface TertiaryAttendanceRemarkWrite {
  readonly purpose: string;
  readonly audience: string;
  readonly authorId: string;
  readonly text: string;
  readonly priorVersion: number | null;
  /** Durable client intent: a replay of it is applied once (FR-007). */
  readonly intentId: string;
  /** Required for a correction; null for the first remark. */
  readonly correctionReason: string | null;
}

export abstract class TertiaryAttendanceStore {
  // --- the assigned-lecturer binding (feature-85, PROVISIONAL) ---
  abstract isAssignedLecturer(
    scope: TertiaryAttendanceScope,
    sessionId: string,
    actorId: string,
  ): Promise<boolean>;
  abstract holdsStaffAssignments(
    scope: TertiaryAttendanceScope,
    offeringId: string,
    staffAssignmentIds: readonly string[],
    actorId: string,
  ): Promise<boolean>;

  // --- sessions and batches (FR-004, FR-005, FR-008) ---
  abstract findBatchByKey(
    scope: TertiaryAttendanceScope,
    offeringId: string,
    idempotencyKey: string,
  ): Promise<CommittedBatch | null>;
  abstract currentTimetableVersion(
    scope: TertiaryAttendanceScope,
    offeringId: string,
    periodId: string,
  ): Promise<number | null>;
  abstract offeringFacts(
    scope: TertiaryAttendanceScope,
    offeringId: string,
    periodId: string,
  ): Promise<OfferingFacts | null>;
  abstract staffAssignment(
    scope: TertiaryAttendanceScope,
    staffAssignmentId: string,
  ): Promise<StaffAssignmentFacts | null>;
  abstract createDraftBatch(
    scope: TertiaryAttendanceScope,
    offeringId: string,
    draft: TertiaryAttendanceBatchDraft,
  ): Promise<CommittedBatch>;
  abstract findBatch(
    scope: TertiaryAttendanceScope,
    batchId: string,
  ): Promise<TertiaryAttendanceStoredBatch | null>;
  abstract findPublicationByKey(
    scope: TertiaryAttendanceScope,
    batchId: string,
    idempotencyKey: string,
  ): Promise<CommittedBatch | null>;
  abstract publicationVersions(
    scope: TertiaryAttendanceScope,
    offeringId: string,
    periodId: string,
  ): Promise<PublicationVersion[]>;
  abstract commitPublication(
    scope: TertiaryAttendanceScope,
    batchId: string,
    commit: TertiaryAttendancePublicationCommit,
  ): Promise<PublicationVersion>;
  abstract listPublishedSessions(
    scope: TertiaryAttendanceScope,
    actorId: string,
    query: TertiaryAttendanceSessionListQuery,
  ): Promise<
    TertiaryAttendanceKeysetPage<TertiaryAttendancePublishedSessionRow>
  >;
  abstract sessionHistory(
    scope: TertiaryAttendanceScope,
    sessionId: string,
  ): Promise<SessionVersion[]>;
  abstract sessionTransitionPolicy(
    scope: TertiaryAttendanceScope,
    sessionId: string,
  ): Promise<SessionTransitionPolicy | null>;
  abstract appendSessionVersion(
    scope: TertiaryAttendanceScope,
    sessionId: string,
    next: SessionVersion,
    expectedPriorVersion: number,
  ): Promise<SessionVersion>;
  abstract sessionRoster(
    scope: TertiaryAttendanceScope,
    sessionId: string,
    actorId: string,
    page: TertiaryAttendancePage,
  ): Promise<TertiaryAttendanceRosterSource | null>;

  // --- records (FR-006, FR-007) ---
  abstract recordAggregate(
    scope: TertiaryAttendanceScope,
    sessionId: string,
  ): Promise<AggregateState | null>;
  abstract commitRecordAggregate(
    scope: TertiaryAttendanceScope,
    sessionId: string,
    next: AggregateState,
    intentId: string,
    provenance: TertiaryAttendanceDecisionProvenance,
  ): Promise<AggregateState>;

  // --- signals (FR-006, FR-010) ---
  abstract appendSignal(
    scope: TertiaryAttendanceScope,
    sessionId: string,
    signal: TertiaryAttendanceSignalWrite,
  ): Promise<{ signalId: string }>;

  // --- QR (FR-011) ---
  abstract qrChallenge(
    scope: TertiaryAttendanceScope,
    challengeId: string,
  ): Promise<QrChallenge | null>;
  abstract issueQrChallenge(
    scope: TertiaryAttendanceScope,
    sessionId: string,
    challenge: QrChallenge,
  ): Promise<QrChallenge>;
  abstract qrLearnerContext(
    scope: TertiaryAttendanceScope,
    challengeId: string,
  ): Promise<QrLearnerContext | null>;

  // --- NFC (FR-012) ---
  abstract nfcReader(
    scope: TertiaryAttendanceScope,
    readerId: string,
  ): Promise<NfcReader | null>;
  abstract nfcContext(
    scope: TertiaryAttendanceScope,
    sessionId: string,
    cardUids?: readonly string[],
  ): Promise<NfcContext | null>;
  abstract appendNfcBatch(
    scope: TertiaryAttendanceScope,
    readerId: string,
    batch: NfcBatch,
    provenance: TertiaryAttendanceBatchProvenance,
  ): Promise<{ batchId: string }>;

  // --- remarks (FR-007) ---
  abstract remarkApproval(
    scope: TertiaryAttendanceScope,
    recordId: string,
  ): Promise<RemarkApproval | null>;
  abstract writeRemark(
    scope: TertiaryAttendanceScope,
    recordId: string,
    remark: TertiaryAttendanceRemarkWrite,
  ): Promise<{ version: number }>;
}

function disabled(): Promise<never> {
  return Promise.reject(
    new DomainException(
      ErrorCode.TERTIARY_ATTENDANCE_DISABLED,
      'Tertiary course attendance is not enabled',
    ),
  );
}

/**
 * Fail-closed provider for every release runtime: each call refuses without
 * reading or revealing anything.
 */
export class DisabledTertiaryAttendanceStore extends TertiaryAttendanceStore {
  isAssignedLecturer(): Promise<never> {
    return disabled();
  }
  holdsStaffAssignments(): Promise<never> {
    return disabled();
  }
  findBatchByKey(): Promise<never> {
    return disabled();
  }
  currentTimetableVersion(): Promise<never> {
    return disabled();
  }
  offeringFacts(): Promise<never> {
    return disabled();
  }
  staffAssignment(): Promise<never> {
    return disabled();
  }
  createDraftBatch(): Promise<never> {
    return disabled();
  }
  findBatch(): Promise<never> {
    return disabled();
  }
  findPublicationByKey(): Promise<never> {
    return disabled();
  }
  publicationVersions(): Promise<never> {
    return disabled();
  }
  commitPublication(): Promise<never> {
    return disabled();
  }
  listPublishedSessions(): Promise<never> {
    return disabled();
  }
  sessionHistory(): Promise<never> {
    return disabled();
  }
  sessionTransitionPolicy(): Promise<never> {
    return disabled();
  }
  appendSessionVersion(): Promise<never> {
    return disabled();
  }
  sessionRoster(): Promise<never> {
    return disabled();
  }
  recordAggregate(): Promise<never> {
    return disabled();
  }
  commitRecordAggregate(): Promise<never> {
    return disabled();
  }
  appendSignal(): Promise<never> {
    return disabled();
  }
  qrChallenge(): Promise<never> {
    return disabled();
  }
  issueQrChallenge(): Promise<never> {
    return disabled();
  }
  qrLearnerContext(): Promise<never> {
    return disabled();
  }
  nfcReader(): Promise<never> {
    return disabled();
  }
  nfcContext(): Promise<never> {
    return disabled();
  }
  appendNfcBatch(): Promise<never> {
    return disabled();
  }
  remarkApproval(): Promise<never> {
    return disabled();
  }
  writeRemark(): Promise<never> {
    return disabled();
  }
}
