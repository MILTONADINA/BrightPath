import {
  ConflictException,
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PLATFORM_MIN_COHORT } from '../alumni-metric-definition.helper';
import { requestDigest } from '../alumni-outcomes-intent.helper';
import { recordAlumniOutcomesSignal } from '../alumni-outcomes-scope.helper';
import type { AlumniOutcomesContext } from '../alumni-outcomes-scope.helper';
import type {
  EvidenceApproverFamily,
  EvidenceFamily,
  NamedEvidenceApprover,
  SourceMember,
  VerifiedEvidence,
} from './evidence-contract';
import type { Prisma } from '@prisma/client';
import type { AlumniOutcomeField } from '../alumni-outcome-grants.port';

const SIGNAL = 'alumni_evidence_refused_total';

export function unavailable(code: string): never {
  recordAlumniOutcomesSignal(SIGNAL, code);
  throw new ServiceUnavailableException({
    code,
    message:
      'Not available until the institution supplies current approved evidence.',
  });
}

/** Only "no version in force"; a closed release or any fault is not that. */
export function isNotInForce(error: unknown): boolean {
  if (!(error instanceof ServiceUnavailableException)) return false;
  const body = error.getResponse();
  return (
    typeof body === 'object' &&
    'code' in body &&
    body.code === 'ALUMNI.EVIDENCE.NOT_IN_FORCE'
  );
}

export function conflict(code: string): never {
  recordAlumniOutcomesSignal(SIGNAL, code);
  throw new ConflictException({
    code,
    message: 'The evidence changed; review the version in force and resubmit.',
  });
}

/**
 * An approval step refused before any effect. `details` is what a screen needs
 * to prompt "invite and name an approver"; the shared filter passes it on only
 * for exceptions that declare provenNoEffect.
 */
export class EvidenceApprovalRefusal extends ForbiddenException {
  readonly provenNoEffect = true as const;

  constructor(
    code: string,
    ctx: AlumniOutcomesContext,
    family: EvidenceApproverFamily,
  ) {
    super({
      code,
      message:
        'Another person the school has named as an approver must publish this.',
      details: {
        action: 'INVITE_AND_NAME_APPROVER',
        approver_family: family,
        school_id: ctx.organizationId,
      },
    });
    recordAlumniOutcomesSignal(SIGNAL, code);
  }
}

export async function assertNamedApprover(
  approvers: NamedEvidenceApprover,
  ctx: AlumniOutcomesContext,
  family: EvidenceApproverFamily,
  personId: string,
  tx: Prisma.TransactionClient,
): Promise<void> {
  if (
    !(await approvers.isNamedApprover(ctx.organizationId, family, personId, tx))
  ) {
    throw new EvidenceApprovalRefusal(
      'ALUMNI.EVIDENCE.NAMED_APPROVER_REQUIRED',
      ctx,
      family,
    );
  }
}

/** Dates are part of the digest: a changed snapshot or window changes it. */
export function receiptDigest(receipt: VerifiedEvidence): string {
  return requestDigest(receipt);
}

export function nonblank(value: string | null): boolean {
  return typeof value === 'string' && value.trim().length > 0;
}

export function current(from: Date, until: Date, now: Date): boolean {
  return from.getTime() <= now.getTime() && now.getTime() < until.getTime();
}

export function assertReceipt(
  receipt: VerifiedEvidence | null,
  ctx: AlumniOutcomesContext,
  family: EvidenceFamily,
  receiptId: string,
  now: Date,
): VerifiedEvidence {
  if (
    !receipt ||
    receipt.id !== receiptId ||
    receipt.tenantId !== ctx.tenantId ||
    receipt.organizationId !== ctx.organizationId ||
    receipt.family !== family
  ) {
    unavailable('ALUMNI.EVIDENCE.UNAVAILABLE');
  }
  const p = receipt.policy;
  if (
    ![
      p.versionRef,
      p.sourceInventoryRef,
      p.purpose,
      p.audience,
      p.legalBasisRef,
      p.retentionRef,
      p.correctionRef,
      p.methodologyRef,
      p.publishedBy,
      p.authoredBy,
      receipt.sourceEvidenceRef,
      receipt.reason,
    ].every(nonblank) ||
    p.publishedBy === p.authoredBy ||
    !Number.isSafeInteger(p.minCohort) ||
    p.minCohort < PLATFORM_MIN_COHORT ||
    !current(p.effectiveFrom, p.effectiveUntil, now) ||
    !current(p.effectiveFrom, p.effectiveUntil, receipt.snapshotAt) ||
    !current(receipt.snapshotAt, receipt.expiresAt, now)
  ) {
    unavailable('ALUMNI.EVIDENCE.POLICY_REQUIRED');
  }
  return receipt;
}

export function grantedMembers(
  receipt: VerifiedEvidence,
  members: readonly SourceMember[],
  field: AlumniOutcomeField,
  now: Date,
): SourceMember[] {
  const ids = new Set<string>();
  for (const member of members) {
    if (
      !nonblank(member.subjectId) ||
      !nonblank(member.sourceRef) ||
      ids.has(member.subjectId)
    ) {
      unavailable('ALUMNI.EVIDENCE.SOURCE_INVALID');
    }
    ids.add(member.subjectId);
  }
  return members.filter((member) =>
    member.grants.some(
      (grant) =>
        grant.field === field &&
        grant.purpose === receipt.policy.purpose &&
        grant.audience === receipt.policy.audience &&
        grant.withdrawn === false &&
        nonblank(grant.evidenceRef) &&
        current(grant.effectiveFrom, grant.effectiveUntil, now) &&
        current(grant.effectiveFrom, grant.effectiveUntil, receipt.snapshotAt),
    ),
  );
}
