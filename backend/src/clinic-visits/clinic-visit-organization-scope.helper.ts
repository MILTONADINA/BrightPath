import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { assertStudentInTenant } from '../counseling/counseling.helpers';
import {
  assertScopeCoversOrganization,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import { requireCurrentConsentPolicy } from '../clinical-encounters/clinical-consent-policy.helper';

/**
 * FR-002 / LB-07: a clinic visit is recorded or changed only under the school's
 * published consent/assent policy. Refuses with CLINICAL.CONSENT_POLICY.MISSING.
 */
export async function assertConsentPolicy(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
): Promise<void> {
  await requireCurrentConsentPolicy(prisma, tenantId, organizationId);
}

/** Stamps the record with the school policy version it was recorded under. */
export async function withConsentPolicy<T extends object>(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  data: T,
): Promise<T & { consent_policy_version_id: string }> {
  const policy = await requireCurrentConsentPolicy(
    prisma,
    tenantId,
    organizationId,
  );
  return { ...data, consent_policy_version_id: policy.id };
}

/**
 * Resolve the student's canonical school before reading or writing medical
 * data, and return it so the caller stamps the visit with that school
 * (FR-010: the leaf organization_id is server-derived, never client-supplied).
 */
export async function assertClinicStudentInScope(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
  scope: ActorOrganizationScope,
): Promise<string> {
  const student = await prisma.students.findFirst({
    where: { id: studentId, tenant_id: tenantId },
    select: { organization_id: true },
  });
  if (!student) throw new NotFoundException('Student not found');
  assertScopeCoversOrganization(
    scope,
    student.organization_id,
    'the student school',
  );
  return student.organization_id;
}

/** Every clinic read and write needs an organization scope; absent means deny. */
export function requireClinicScope(
  scope: ActorOrganizationScope | undefined,
): ActorOrganizationScope {
  if (!scope) {
    throw new ForbiddenException('Clinic organization scope is required');
  }
  return scope;
}

/** A live (not soft-deleted, not erasure-restricted) visit of the tenant, or 404. */
export async function findLiveClinicVisit(
  prisma: PrismaService,
  tenantId: string,
  id: string,
) {
  const found = await prisma.clinic_visits.findFirst({
    where: { id, tenant_id: tenantId, deleted_at: null, restricted_at: null },
    select: { id: true, student_id: true, organization_id: true },
  });
  if (!found) throw new NotFoundException(`Clinic visit ${id} not found`);
  return found;
}

/**
 * The school a visit moves to when its learner changes; undefined when the
 * learner does not change. The new learner must be in the tenant and in the
 * actor's scope.
 */
export async function resolveMovedVisitSchool(
  prisma: PrismaService,
  tenantId: string,
  studentId: string | undefined,
  scope: ActorOrganizationScope,
): Promise<string | undefined> {
  if (studentId === undefined) return undefined;
  await assertStudentInTenant(prisma, tenantId, studentId);
  return assertClinicStudentInScope(prisma, tenantId, studentId, scope);
}

/**
 * The clinic predicate for every visit the route-authorizing role rows reach.
 * FR-010: clinical rows carry the learner's leaf organization_id, so the
 * predicate is the scoped school set itself. No student id set is materialised
 * first. Tenant-wide scope adds no school predicate; the caller's tenant_id is
 * always applied by the query that uses this predicate.
 */
export function clinicStudentScopeWhere(
  scope: ActorOrganizationScope,
): Prisma.clinic_visitsWhereInput {
  if (scope.tenantWide) return {};
  return { organization_id: { in: scope.organizationIds } };
}
