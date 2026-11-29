import { Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { isImpersonatedRequest } from '../common/request-identity';
import { requireActorId } from '../common/require-actor-id';
import type { RoleCapability } from '../auth/role-grants/first-school-role.catalogue';
import { schoolCapabilityGrants } from '../auth/role-grants/school-capability-grants.helper';

/**
 * Grade verification is a grade review transition. Its authority is the list A
 * approval capability issued as a role grant (OWNER-GRANT-001: "Role names are
 * labels: authority is per catalogued operation, scope and effective dates in
 * each grant"; feature 01 Write scope: "a role label or rank (`teacher`,
 * `hod`, ...) grants none"). A department headship or a `department_delegations`
 * row only narrows WHICH department's grades a holder may verify (feature 13
 * FR-002, FR-004); neither ever grants the right.
 *
 * This file and grade-review-target.helper.ts are the ONE authorization path
 * for every legacy grade review transition: POST /hod/grades/verify, the
 * assessment verify-hod and reject steps, the generic assessment status edges
 * into or out of `verified` and into `released`, the legacy grade publish, the
 * assessment release and exam-officer verify steps and the assessment-batch
 * publish (each of the last four stamps verified_by/verified_at and publishes).
 */
export const GRADE_VERIFY_CAPABILITY: RoleCapability = 'BP-GRADE-APPROVE-001';

/**
 * The legacy grade publish writes the approval evidence (verified_by,
 * verified_at) AND makes the grade the published value in one act, so it needs
 * both list A capabilities in the grade's school: feature 01 Write scope
 * "none implies another", FR-008 "omitting a stage MUST never auto-approve it".
 */
export const GRADE_PUBLISH_CAPABILITIES: readonly RoleCapability[] = [
  GRADE_VERIFY_CAPABILITY,
  'BP-GRADE-PUBLISH-001',
];

const logger = new Logger('HodGradeVerifyCapability');

export type GradeReviewDenialReason =
  | 'impersonated'
  | 'no_grant'
  | 'uncovered_department'
  | 'self_review'
  /** The spec names no capability for the act: refused for everyone. */
  | 'unnamed_capability';

/**
 * Rule 8: log the denial as a reason counter only, never a tenant, user,
 * department, assessment, grade or grant identifier.
 */
export function logGradeReviewDenial(reason: GradeReviewDenialReason): void {
  logger.warn(`hod_grade_verify_denied_total{reason=${reason}}`);
}

/** Logged INV-AUTHZ-048 refusal: the registered code; the body names no role. */
export function gradeReviewRefusal(
  reason: GradeReviewDenialReason,
): DomainException {
  logGradeReviewDenial(reason);
  return new DomainException(
    ErrorCode.OPERATION_NOT_PERMITTED,
    'This operation is not permitted.',
  );
}

export interface GradeReviewer {
  userId: string;
  /** True when `userId` is an impersonated user (never lend their grants). */
  impersonated?: boolean;
}

/**
 * The principal whose grants decide grade verification. An impersonated
 * request is refused: `sub` is the impersonated user, so reading grants by it
 * would lend that user's approval capability to the impersonator.
 */
export function gradeVerifierPrincipalId(req: {
  user?: {
    sub?: string | null;
    actorSub?: string | null;
    impersonationSessionId?: string | null;
  };
}): string {
  if (isImpersonatedRequest(req)) throw gradeReviewRefusal('impersonated');
  return requireActorId(req.user?.sub);
}

/**
 * The leaf schools of the tenant in which the principal holds a CURRENT grant
 * of EVERY capability in `capabilities` (not revoked, in effect, active leaf
 * school; schoolCapabilityGrants). Never throws; empty means "nowhere".
 */
export async function gradeReviewSchools(
  prisma: PrismaService,
  tenantId: string,
  principalId: string,
  capabilities: readonly RoleCapability[] = [GRADE_VERIFY_CAPABILITY],
): Promise<string[]> {
  const grants = await schoolCapabilityGrants(prisma, {
    tenantId,
    principalId,
    capabilities,
  });
  const held = new Map<string, Set<RoleCapability>>();
  for (const g of grants) {
    const set = held.get(g.organizationId) ?? new Set<RoleCapability>();
    set.add(g.capability);
    held.set(g.organizationId, set);
  }
  return [...held]
    .filter(([, caps]) => capabilities.every((c) => caps.has(c)))
    .map(([school]) => school)
    .sort();
}

/** As gradeReviewSchools, but refuses an impersonated or grant-less caller. */
export async function requireGradeReviewSchools(
  prisma: PrismaService,
  tenantId: string,
  reviewer: GradeReviewer,
  capabilities: readonly RoleCapability[] = [GRADE_VERIFY_CAPABILITY],
): Promise<string[]> {
  if (reviewer.impersonated) throw gradeReviewRefusal('impersonated');
  const schools = await gradeReviewSchools(
    prisma,
    tenantId,
    reviewer.userId,
    capabilities,
  );
  if (schools.length === 0) throw gradeReviewRefusal('no_grant');
  return schools;
}

/**
 * The subject predicate of a reviewable grade or assessment: its department
 * sits in one of `schools`, inside the tenant. A subject with no department,
 * or a department with no school, never matches (Prisma bypasses RLS, so the
 * tenant and school predicates travel in the query).
 */
export function reviewableSubjectWhere(
  tenantId: string,
  schools: readonly string[],
): Prisma.subjectsWhereInput {
  return {
    tenant_id: tenantId,
    departments: {
      is: { tenant_id: tenantId, organization_id: { in: [...schools] } },
    },
  };
}

/**
 * A generic status edge that is a grade review decision: entering `verified`
 * (approve) or leaving it for anything but `released` (reject / un-approve).
 * verified -> released is the release step, not a review decision.
 */
export function isGradeReviewEdge(
  current: string | null | undefined,
  target: string,
): boolean {
  const from = current ?? 'draft';
  if (from === target) return false;
  if (target === 'verified') return true;
  return from === 'verified' && target !== 'released';
}

/**
 * A generic status edge into `released`. Release stamps verified_by and
 * verified_at on every not-yet-verified grade of the assessment (the approval
 * evidence) and makes the grades the published value, so it is the same
 * approve-and-publish act as the legacy grade publish.
 */
export function isGradeReleaseEdge(
  current: string | null | undefined,
  target: string,
): boolean {
  return target === 'released' && (current ?? 'draft') !== 'released';
}

/**
 * The capabilities a generic assessment status edge needs, or null when the
 * edge is neither a review decision nor a release: entering `released` needs
 * GRADE_PUBLISH_CAPABILITIES (approve AND publish); any other review edge
 * needs BP-GRADE-APPROVE-001.
 */
export function gradeStatusEdgeCapabilities(
  current: string | null | undefined,
  target: string,
): readonly RoleCapability[] | null {
  if (isGradeReleaseEdge(current, target)) return GRADE_PUBLISH_CAPABILITIES;
  if (isGradeReviewEdge(current, target)) return [GRADE_VERIFY_CAPABILITY];
  return null;
}
