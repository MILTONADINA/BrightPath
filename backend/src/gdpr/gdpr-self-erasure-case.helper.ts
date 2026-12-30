import { ConflictException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import {
  rightsCaseDedupeKey,
  subjectDigest,
} from '../privacy-rights/rights-case-policy.helper';
import { isUniqueViolation } from '../privacy-rights/privacy-rights-scope.helper';
import { SELF_SERVICE_INTAKE_CHANNEL } from '../privacy-rights/dto/privacy-rights-case.dto';

/**
 * SEC-F14 / DEC-ERASURE — self-service erasure is a REQUEST, never an execution.
 *
 * Decided 2026-11-18 (feature 83 FR-012/FR-013/US-83.11): every self-erasure
 * (student, parent or staff) opens a review case and nothing is deleted
 * immediately. Attendance registers, grades and financial records are retained
 * by design; the school as controller decides through the privacy-rights
 * decision/fulfilment flow, and the admin erasure route runs only from an
 * approved case (gdpr-erasure-case.guard). Retention periods come from counsel
 * (LB-08), never a built-in default.
 *
 * POST /gdpr/me/data-erasure therefore only opens (or re-joins) an ERASURE
 * rights case with requester authority UNVERIFIED (a bearer token alone is not
 * identity evidence; a phished password must not destroy records). The case is
 * keyed on the subject's profile id, the same key staff intake resolves a
 * claimed subject to, so a staff-opened and a subject-opened case merge.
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
  'students' | 'user_roles' | 'rights_cases' | 'audit_logs' | '$transaction'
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
 * Schools a non-learner subject (parent, staff) holds a role in. Only used to
 * pick the filing leaf, so two distinct schools are enough to know the case
 * must be filed tenant-level.
 */
async function subjectRoleSchools(
  prisma: Pick<PrismaService, 'user_roles'>,
  userId: string,
  tenantId: string,
): Promise<string[]> {
  const rows = await prisma.user_roles.findMany({
    where: {
      user_id: userId,
      tenant_id: tenantId,
      organization_id: { not: null },
    },
    select: { organization_id: true },
    distinct: ['organization_id'],
    take: 2,
  });
  return rows
    .map((row) => row.organization_id)
    .filter((id): id is string => typeof id === 'string');
}

/** Open or re-join the subject's ERASURE case. Never erases anything. */
export async function openSelfErasureCase(
  prisma: SelfErasureCasePrisma,
  userId: string,
  tenantId: string,
  reason: string | null = null,
): Promise<SelfErasurePendingReview> {
  const learnerSchools = await subjectStudentSchools(prisma, userId, tenantId);
  const schools =
    learnerSchools.length > 0
      ? learnerSchools
      : await subjectRoleSchools(prisma, userId, tenantId);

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
          // One school files the case under that leaf; a subject in several
          // schools (or none) files a tenant-level case.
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
      'Nothing is deleted until the school approves it, and records the ' +
      'school must keep (attendance, grades and financial records) are retained. ' +
      'Clinical history is not deleted either: it is kept under restriction.',
    caseRef: caseId,
  };
}
