import { BadRequestException } from '@nestjs/common';
import { RANKING_CRITERIA_KINDS } from './lms-analytics-recognition.helper';

/**
 * Feature 63 FR-008: a recognition exists only as a separately approved
 * definition. This helper validates a definition draft before it is stored.
 * Pure: no Prisma, no HTTP beyond the thrown error type.
 */

export const RECOGNITION_AUDIENCE = 'learner_and_authorised_staff';

/**
 * Mutable boolean or "optional" flags that must never activate publication
 * (FR-008). Compared on normalised keys (lower-case, letters only).
 */
const ACTIVATION_FLAG_KEYS: ReadonlySet<string> = new Set([
  'ispublic',
  'public',
  'optional',
  'enabled',
  'active',
  'published',
]);

export interface RecognitionDefinitionDraftInput {
  code: string;
  criteria: Record<string, unknown>;
  criteriaKind: string;
  audience: string;
  altText: string;
  correctionRule: string;
  consentRef: string;
  effectiveFrom: Date;
  effectiveTo: Date | null;
  createdBy: string;
}

export interface RecognitionDefinitionDraft extends RecognitionDefinitionDraftInput {
  versionNo: 1;
  approvedBy: null;
  approvedAt: null;
}

function invalid(message: string): BadRequestException {
  return new BadRequestException({
    code: 'RECOGNITION.DEFINITION.INVALID',
    message,
  });
}

function normaliseKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z]/g, '');
}

/** Field names (never values) of activation flags found in the request body. */
export function findActivationFlags(body: Record<string, unknown>): string[] {
  return Object.keys(body).filter((key) =>
    ACTIVATION_FLAG_KEYS.has(normaliseKey(key)),
  );
}

/**
 * Validates a new recognition definition draft. Every field the database
 * requires is checked here as well, so an invalid draft never reaches the
 * store. The draft always starts unapproved (version 1, no approver).
 */
export function buildRecognitionDefinitionDraft(
  input: RecognitionDefinitionDraftInput,
): RecognitionDefinitionDraft {
  const required: Array<[string, string]> = [
    ['code', input.code],
    ['criteriaKind', input.criteriaKind],
    ['altText', input.altText],
    ['correctionRule', input.correctionRule],
    ['consentRef', input.consentRef],
  ];
  for (const [field, value] of required) {
    if (value.trim() === '') throw invalid(`${field} is required`);
  }
  if (RANKING_CRITERIA_KINDS.has(input.criteriaKind)) {
    throw new BadRequestException({
      code: 'RECOGNITION.DEFINITION.RANKING_FORBIDDEN',
      message: 'ranking, leaderboard and streak criteria cannot be published',
    });
  }
  if (input.audience !== RECOGNITION_AUDIENCE) {
    throw invalid('audience is not permitted');
  }
  if (
    input.effectiveTo !== null &&
    input.effectiveTo.getTime() <= input.effectiveFrom.getTime()
  ) {
    throw invalid('effectiveTo must be after effectiveFrom');
  }
  return {
    ...input,
    versionNo: 1,
    approvedBy: null,
    approvedAt: null,
  };
}

/**
 * Separation of duties (FR-008): the approver must be a different actor from
 * the creator. Returns the denial code, or null when approval may proceed.
 */
export function approvalDenial(
  createdBy: string,
  approverId: string,
): 'RECOGNITION.DEFINITION.SELF_APPROVAL' | null {
  return createdBy === approverId
    ? 'RECOGNITION.DEFINITION.SELF_APPROVAL'
    : null;
}
