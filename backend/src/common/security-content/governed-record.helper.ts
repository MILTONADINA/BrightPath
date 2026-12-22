import { HttpException } from '@nestjs/common';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { idempotencyFingerprint } from '../idempotency-fingerprint.helper';

/**
 * Shared rules of the governed record lifecycles (feature 33 FR-016..FR-020):
 * draft, then publication by a different person through a port that refuses by
 * default; every write applied once per intent id; nothing updated or deleted.
 */

export type SchoolRecordFamily =
  'security.entry_procedure' | 'security.retention_policy';
export type PlatformRecordFamily =
  'platform.security_profile' | 'platform.redirect_allowlist';

/** Who the school named to publish a family. Names and rank never grant. */
export interface SchoolApproverPort {
  isNamedApprover(
    schoolId: string,
    family: SchoolRecordFamily,
    personId: string,
  ): Promise<boolean>;
}
export const SCHOOL_APPROVERS = 'SECURITY_SCHOOL_APPROVERS';
export const REFUSING_SCHOOL_APPROVERS: SchoolApproverPort = {
  isNamedApprover: () => Promise.resolve(false),
};

/** Which platform operator may draft, and which may approve, a family. */
export interface PlatformOperatorPort {
  mayDraft(family: PlatformRecordFamily, personId: string): Promise<boolean>;
  mayApprove(family: PlatformRecordFamily, personId: string): Promise<boolean>;
}
export const PLATFORM_OPERATORS = 'SECURITY_PLATFORM_OPERATORS';
export const REFUSING_PLATFORM_OPERATORS: PlatformOperatorPort = {
  mayDraft: () => Promise.resolve(false),
  mayApprove: () => Promise.resolve(false),
};

const REFUSALS = {
  APPROVER_REQUIRED: 403,
  SELF_APPROVAL: 403,
  OPERATOR_REQUIRED: 403,
  STALE: 409,
  ALREADY_PUBLISHED: 409,
  INVALID: 422,
  WEAKENING_UNACKNOWLEDGED: 409,
} as const;

/** A refusal with a stable code; nothing has been written when it is thrown. */
export function versionRefusal(
  kind: keyof typeof REFUSALS,
  message: string,
  details?: Record<string, unknown>,
): HttpException {
  const refusal = new HttpException(
    {
      code: `SECURITY.VERSION.${kind}`,
      message,
      details: details ?? null,
    },
    REFUSALS[kind],
  );
  // The global filter passes details through only for a proven no-effect refusal.
  return Object.assign(refusal, { provenNoEffect: true });
}

const INVITE = 'INVITE_AND_NAME_APPROVER';

export async function requireNamedApprover(
  approvers: SchoolApproverPort,
  schoolId: string,
  family: SchoolRecordFamily,
  personId: string,
): Promise<void> {
  if (await approvers.isNamedApprover(schoolId, family, personId)) return;
  throw versionRefusal(
    'APPROVER_REQUIRED',
    'Only a person the school named for this record may publish it',
    { family, next_step: INVITE },
  );
}

export function refuseSelfApproval(
  drafterId: string,
  approverId: string,
  family: SchoolRecordFamily | PlatformRecordFamily,
): void {
  if (drafterId !== approverId) return;
  throw versionRefusal(
    'SELF_APPROVAL',
    'The person who drafted a version cannot publish it',
    { family, next_step: INVITE },
  );
}

export async function requirePlatformOperator(
  operators: PlatformOperatorPort,
  step: 'draft' | 'approve',
  family: PlatformRecordFamily,
  personId: string | undefined,
): Promise<string> {
  const allowed =
    !!personId &&
    (step === 'draft'
      ? await operators.mayDraft(family, personId)
      : await operators.mayApprove(family, personId));
  if (personId && allowed) return personId;
  throw versionRefusal(
    'OPERATOR_REQUIRED',
    'A named platform operator is required for this step',
    { family },
  );
}

/** Digest of one request: operation, actor, scope and body. */
export function intentDigest(operation: string, body: unknown): string {
  return idempotencyFingerprint(`brightpath-governed-v1:${operation}`, body);
}

export function isUniqueViolation(error: unknown): boolean {
  return (error as { code?: unknown } | null)?.code === 'P2002';
}

/**
 * Apply one write once. A stored row under the same intent answers a replay
 * (or refuses a different request); a concurrent twin that loses the unique
 * race is answered from the winner; any other unique collision is `collided`.
 */
export async function applyOnce<T extends { request_digest: string }>(options: {
  digest: string;
  find: () => Promise<T | null>;
  effect: () => Promise<T>;
  collided: () => Promise<never>;
}): Promise<T> {
  const replay = (row: T): T => {
    if (row.request_digest !== options.digest) {
      throw new DomainException(
        ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
        'This intent id was already used for a different request',
      );
    }
    return row;
  };
  const prior = await options.find();
  if (prior) return replay(prior);
  try {
    return await options.effect();
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const winner = await options.find();
    if (winner) return replay(winner);
    return options.collided();
  }
}

/** Keyset paging: default 25, at most 100. */
export function governedPageLimit(limit?: number): number {
  if (!limit || !Number.isInteger(limit) || limit < 1) return 25;
  return Math.min(limit, 100);
}

/** Rows strictly after (field, id) in `field desc, id desc` order. */
export function keysetAfter<K extends string, V extends Date | number>(
  field: K,
  value: V,
  id: string,
) {
  return {
    OR: [{ [field]: { lt: value } }, { [field]: value, id: { lt: id } }],
  };
}

export function governedPage<T extends { id: string }>(
  rows: T[],
  limit: number,
) {
  const data = rows.slice(0, limit);
  const more = rows.length > limit;
  return {
    data,
    has_more: more,
    next_cursor: more ? data[data.length - 1].id : null,
  };
}

export function unknownCursor(): HttpException {
  return versionRefusal('INVALID', 'Unknown page cursor', { field: 'cursor' });
}
