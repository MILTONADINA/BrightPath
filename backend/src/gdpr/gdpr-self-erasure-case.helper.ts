import { ConflictException, ForbiddenException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import {
  rightsCaseDedupeKey,
  subjectDigest,
} from '../privacy-rights/rights-case-policy.helper';
import { isUniqueViolation } from '../privacy-rights/privacy-rights-scope.helper';
import { SELF_SERVICE_INTAKE_CHANNEL } from '../privacy-rights/dto/privacy-rights-case.dto';

/**
 * SEC-F14 — a learner's self-service erasure is a REQUEST, never an execution.
 *
 * Attendance registers, grades, enrolments and clinical records are statutory
 * school records (GDPR Art. 17(3)(b)/(e) exemptions). Feature 83 FR-012/FR-013
 * and US-83.11 require erasure to run as a versioned rights case decided by the
 * school as controller, and to preserve immutable academic history where
 * retention authority requires it; retention periods come from counsel
 * (LB-08), never a built-in default. CLAUDE.md: academic and financial history
 * is retained by design.
 *
 * So when the authenticated subject owns any `students` row in the tenant,
 * POST /gdpr/me/data-erasure only opens (or re-joins) an ERASURE rights case
 * filed under the learner's school, with requester authority UNVERIFIED (a
 * bearer token alone is not identity evidence; a phished password must not
 * destroy records). Nothing is deleted, withdrawn or anonymized here; the
 * school decides through the privacy-rights decision/fulfilment flow.
 */
export { SELF_SERVICE_INTAKE_CHANNEL };

export interface SelfErasurePendingReview {
  success: true;
  status: 'pending_review';
  message: string;
  caseRef: string;
}

type SelfErasureCasePrisma = Pick<
  PrismaService,
  'students' | 'rights_cases' | 'audit_logs' | '$transaction'
>;

/** Students rows the subject owns in this tenant (inherently ~1). */
export async function subjectStudentSchools(
  prisma: Pick<PrismaService, 'students'>,
  userId: string,
  tenantId: string,
): Promise<string[]> {
  const rows = await prisma.students.findMany({
    // prisma-scan-allow-unbounded: an identity's own student rows are bounded
    // (~1); a cap could miss the row that makes the records statutory.
    where: { profile_id: userId, tenant_id: tenantId },
    select: { organization_id: true },
  });
  return [...new Set(rows.map((row) => row.organization_id))];
}

/**
 * Open or re-join the subject's ERASURE case. Returns null when the subject
 * owns no student record (no statutory learner records to protect).
 */
export async function openSelfErasureCaseIfLearner(
  prisma: SelfErasureCasePrisma,
  userId: string,
  tenantId: string,
  reason: string | null = null,
): Promise<SelfErasurePendingReview | null> {
  const schools = await subjectStudentSchools(prisma, userId, tenantId);
  if (schools.length === 0) return null;

  const dedupeKey = rightsCaseDedupeKey(tenantId, userId, 'ERASURE');
  const openCase = () =>
    prisma.rights_cases.findFirst({
      where: {
        tenant_id: tenantId,
        dedupe_key: dedupeKey,
        status: { not: 'CLOSED' },
      },
      select: { id: true },
    });

  let caseId: string;
  try {
    caseId = await prisma.$transaction(async (tx) => {
      const existing = await tx.rights_cases.findFirst({
        where: {
          tenant_id: tenantId,
          dedupe_key: dedupeKey,
          status: { not: 'CLOSED' },
        },
        select: { id: true },
      });
      if (existing) return existing.id;
      const created = await tx.rights_cases.create({
        data: {
          tenant_id: tenantId,
          // One learner school files the case under that leaf; a learner
          // enrolled in several schools files a tenant-level case.
          organization_id: schools.length === 1 ? schools[0] : null,
          case_type: 'ERASURE',
          intake_channel: SELF_SERVICE_INTAKE_CHANNEL,
          requester_authority: 'UNVERIFIED',
          requester_ref: userId,
          // SEC-F8-REV-5: the subject is the authenticated user themself, so
          // the handler queue can resolve the learner without re-asking; the
          // requester authority stays UNVERIFIED until the school verifies.
          subject_ref: userId,
          intake_reason: reason?.trim() ? reason.trim().slice(0, 2000) : null,
          subject_digest: subjectDigest(tenantId, userId),
          dedupe_key: dedupeKey,
          intent_id: randomUUID(),
          recorded_by: userId,
        },
        select: { id: true },
      });
      await tx.audit_logs.create({
        data: {
          tenant_id: tenantId,
          user_id: userId,
          action: 'privacy.rights_case.opened',
          resource_type: 'rights_case',
          resource_id: created.id,
          changes: {
            case_type: 'ERASURE',
            intake_channel: SELF_SERVICE_INTAKE_CHANNEL,
          },
          status: 'success',
        },
      });
      return created.id;
    });
  } catch (err) {
    if (!isUniqueViolation(err)) throw err;
    // A concurrent self-request won the open-case index: converge on it.
    const winner = await openCase();
    if (!winner) throw new ConflictException('Erasure request is in progress');
    caseId = winner.id;
  }

  return {
    success: true,
    status: 'pending_review',
    message:
      'Your erasure request has been recorded for review by your school. ' +
      'Records the school must legally retain are not deleted by this request.',
    caseRef: caseId,
  };
}

/**
 * SEC-F14 in-transaction re-check: a subject may never EXECUTE erasure of their
 * own learner records, so a students row created after the routing check still
 * fails closed instead of reaching the cascade.
 */
export function assertSelfErasureExcludesLearner(
  subjectInitiated: boolean,
  studentIds: readonly string[],
): void {
  if (subjectInitiated && studentIds.length > 0) {
    throw new ForbiddenException(
      'Learner records are erased only through a reviewed rights case',
    );
  }
}
