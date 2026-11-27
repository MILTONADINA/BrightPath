import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type {
  LmsQuizDraftPolicy,
  LmsQuizDraftQuestion,
} from '../common/graph-lms-quiz-journey-policy-helper';
import type { LmsQuizJourneyCapability } from '../common/capabilities/lms-quiz-journey.capabilities';

/**
 * Ports to records this feature does not own (spec "Assumptions" and "Out of Scope"):
 * quiz drafts, question/policy versions and answer entries belong to BPB-LMS-QUIZ-MODEL
 * (feature 71); accommodations live in their own partition; capability grants have no source
 * yet (OWNER-GRANT-001). Until each owner binds an adapter, the default adapter refuses, so
 * every dependent operation stays disabled instead of guessing (fail closed).
 */

export interface LmsQuizJourneyScope {
  tenantId: string;
  organizationId: string;
}

export interface LmsQuizDraft {
  quizId: string;
  organizationId: string;
  classSectionId: string;
  subjectId: string;
  /** Draft version the publish request is compared-and-set against. */
  baseVersion: number;
  questions: LmsQuizDraftQuestion[];
  policies: LmsQuizDraftPolicy[];
  /** Approved timing values (LB-07); never defaulted by this feature. */
  durationSeconds: number | null;
  attemptAllowance: number | null;
  capAtWindowClose: boolean | null;
  requestedModes: string[];
}

export interface LmsQuizDraftSource {
  loadDraft(
    tx: Prisma.TransactionClient,
    scope: LmsQuizJourneyScope,
    quizId: string,
  ): Promise<LmsQuizDraft | null>;
}

export type LmsAnswerStoreOutcome =
  | { kind: 'saved' }
  | { kind: 'replayed' }
  | { kind: 'conflict' };

export interface LmsAnswerEntryInput {
  attemptId: string;
  questionId: string;
  sequence: number;
  response: Record<string, unknown>;
  receivedAt: Date;
}

export interface LmsAnswerStore {
  /** Stores one versioned entry; unique (attempt_id, question_id, sequence) is the backstop. */
  save(
    tx: Prisma.TransactionClient,
    scope: LmsQuizJourneyScope,
    entry: LmsAnswerEntryInput,
  ): Promise<LmsAnswerStoreOutcome>;
  /** Count of acknowledged entries; no answer content leaves the store through this port. */
  countAcknowledged(
    tx: Prisma.TransactionClient,
    scope: LmsQuizJourneyScope,
    attemptId: string,
  ): Promise<number>;
}

export interface LmsAccommodationSource {
  /** Current approved accommodation version for the learner, or null when none applies. */
  currentFor(
    tx: Prisma.TransactionClient,
    scope: LmsQuizJourneyScope,
    learnerId: string,
    publicationId: string,
  ): Promise<{ versionId: string; extraSeconds: number } | null>;
}

export interface LmsQuizCapabilityGrants {
  holds(
    scope: LmsQuizJourneyScope,
    userId: string,
    capability: LmsQuizJourneyCapability,
  ): Promise<boolean>;
}

export const LMS_QUIZ_DRAFT_SOURCE = Symbol('LMS_QUIZ_DRAFT_SOURCE');
export const LMS_ANSWER_STORE = Symbol('LMS_ANSWER_STORE');
export const LMS_ACCOMMODATION_SOURCE = Symbol('LMS_ACCOMMODATION_SOURCE');
export const LMS_QUIZ_CAPABILITY_GRANTS = Symbol('LMS_QUIZ_CAPABILITY_GRANTS');

function modelUnavailable(): DomainException {
  return new DomainException(
    ErrorCode.LMS_QUIZ_MODEL_UNAVAILABLE,
    'The quiz model is not available in this release.',
  );
}

@Injectable()
export class UnboundLmsQuizDraftSource implements LmsQuizDraftSource {
  loadDraft(): Promise<LmsQuizDraft | null> {
    return Promise.reject(modelUnavailable());
  }
}

@Injectable()
export class UnboundLmsAnswerStore implements LmsAnswerStore {
  save(): Promise<LmsAnswerStoreOutcome> {
    return Promise.reject(modelUnavailable());
  }
  countAcknowledged(): Promise<number> {
    return Promise.reject(modelUnavailable());
  }
}

@Injectable()
export class UnboundLmsAccommodationSource implements LmsAccommodationSource {
  currentFor(): Promise<{ versionId: string; extraSeconds: number } | null> {
    return Promise.reject(modelUnavailable());
  }
}

/** Deny-by-default: no grant source exists until OWNER-GRANT-001 is decided. */
@Injectable()
export class DenyAllLmsQuizCapabilityGrants implements LmsQuizCapabilityGrants {
  holds(): Promise<boolean> {
    return Promise.resolve(false);
  }
}
