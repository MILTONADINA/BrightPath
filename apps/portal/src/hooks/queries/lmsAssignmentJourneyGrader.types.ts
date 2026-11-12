/**
 * Feature 64 grader and delivery-retry wire types (FR-003, FR-008, US-64.3).
 * TODO(feature-64): replace with the generated @brightpath/shared types after
 * `swagger:export` regenerates backend/openapi.json. They mirror
 * LmsAssignmentJourneyGraderAttemptDto and LmsAssignmentJourneyDeliveryRetryResultDto.
 */
export interface JourneyDeliveryRetry {
  deliveryId: string;
  state: 'PENDING' | 'PROVIDER_ACCEPTED' | 'DELIVERED' | 'FAILED' | 'INDETERMINATE' | string;
}

export type JourneyLateness = 'ON_TIME' | 'LATE' | 'WITHIN_EXTENSION' | 'REVIEW_REQUIRED';

/** One grader attempt row: minimum learner fields only (an opaque ref and a display name). */
export interface JourneyGraderAttempt {
  attemptId: string;
  attemptNo: number;
  versionId: string;
  versionNo: number | null;
  /** Exact decimal string of the attempt's assignment version maximum. */
  maxScore: string | null;
  outcome: string;
  receiptAt: string;
  lateness: JourneyLateness | null;
  files: { fileId: string; state: string }[];
  latestResultId: string | null;
  latestResultVersion: number | null;
  learner: { studentRef: string; displayName: string | null };
}
