import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  type ActorOrganizationScope,
  resolveActorCapabilityOrganizationScope,
  scopeCoversOrganization,
  scopeCoversRecordOrganization,
} from '../../common/organization-scope.helper';
import {
  resolveRestrictedRoles,
  assertOwnStudentScope,
  isParentOrStudentOnly,
} from './secondary-university-idor-guard';

/**
 * R18-02: validate the client-supplied `patron_id` FK on a `student_clubs` write
 * (`patron_id` → staff) belongs to the caller's tenant BEFORE the row is
 * written.
 *
 * Prisma runs with the DB role that BYPASSES RLS and the DB FK constraint only
 * requires the staff row to exist in SOME tenant. Without this guard a tenant-A
 * caller could point `patron_id` at another tenant's staff member — the club
 * row is stamped tenant_id=A but references foreign staff. JssClubsService
 * .getClubs then eagerly `include: { staff: true }` with NO tenant predicate on
 * the join, leaking the foreign staff member's full PII (names, contact,
 * employment) back to tenant A. Mirrors the activities-sports coach_id guard
 * (R11) — and is a wider leak because getClubs returns the full staff row
 * (`staff: true`) rather than `staff: { select: { id } }`. A null/undefined
 * value clears the field and is allowed.
 *
 * Lives in its own file so JssClubsService stays under the backend god-file
 * line limit.
 */
export async function assertPatronInTenant(
  prisma: PrismaService,
  tenantId: string,
  patronId?: string | null,
): Promise<void> {
  if (!patronId) return;
  const staff = await prisma.staff.findFirst({
    where: { id: patronId, tenant_id: tenantId, deleted_at: null },
    select: { id: true },
  });
  if (!staff) throw new NotFoundException('Club patron not found');
}

/** Resolve the actor tenant/profile and the route-authorizing school scope. */
export async function resolveJssActorContext(
  prisma: PrismaService,
  userId: string,
  suppliedScope: ActorOrganizationScope | undefined,
  capabilityRoles: readonly string[],
) {
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true, organization_id: true },
  });
  if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');
  const scope =
    suppliedScope ??
    (await resolveActorCapabilityOrganizationScope(
      prisma,
      profile.tenant_id,
      userId,
      capabilityRoles,
    ));
  return {
    tenantId: profile.tenant_id,
    profileOrganizationId: profile.organization_id ?? null,
    scope,
  };
}

/** Select a deterministic school for a create route with no organization DTO. */
export function resolveClubCreateOrganization(
  scope: ActorOrganizationScope,
  profileOrganizationId: string | null,
): string | null {
  if (scope.tenantWide) return profileOrganizationId;
  if (scope.organizationIds.length === 1) return scope.organizationIds[0];
  if (
    profileOrganizationId &&
    scope.organizationIds.includes(profileOrganizationId)
  ) {
    return profileOrganizationId;
  }
  throw new ForbiddenException(
    'A single authorized school is required to create a club',
  );
}

/** Hide another school's club behind the same not-found boundary. */
export function assertClubRecordInScope(
  scope: ActorOrganizationScope,
  organizationId: string | null | undefined,
): void {
  if (!scopeCoversRecordOrganization(scope, organizationId)) {
    throw new NotFoundException('Club not found');
  }
}

/** A patron must be live, authorized, and in the concrete club school. */
export async function assertPatronInClubScope(
  prisma: PrismaService,
  tenantId: string,
  patronId: string | null | undefined,
  clubOrganizationId: string | null,
  scope: ActorOrganizationScope,
): Promise<void> {
  if (!patronId) return;
  const patron = await prisma.staff.findFirst({
    where: { id: patronId, tenant_id: tenantId, deleted_at: null },
    select: { id: true, organization_id: true },
  });
  if (
    !patron ||
    !scopeCoversOrganization(scope, patron.organization_id) ||
    (clubOrganizationId !== null &&
      patron.organization_id !== clubOrganizationId)
  ) {
    throw new NotFoundException('Club patron not found');
  }
}

/** A club membership may never bridge two schools inside one tenant. */
export async function assertClubStudentOrganization(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
  clubOrganizationId: string | null,
  scope: ActorOrganizationScope,
): Promise<void> {
  assertClubRecordInScope(scope, clubOrganizationId);
  const student = await prisma.students.findFirst({
    where: { id: studentId, tenant_id: tenantId, deleted_at: null },
    select: { id: true, organization_id: true },
  });
  if (
    !student ||
    !scopeCoversOrganization(scope, student.organization_id) ||
    (clubOrganizationId !== null &&
      student.organization_id !== clubOrganizationId)
  ) {
    throw new NotFoundException('Club or student not found');
  }
}

/**
 * Resolve the target `students.id` for a STUDENT-callable club join/leave write
 * with a horizontal-IDOR guard.
 *
 * `JoinClubDto`/`LeaveClubDto` carry an optional `student_id` that was only
 * tenant-validated downstream, so a STUDENT could supply a classmate's
 * `students.id` to forge or remove that peer's `club_memberships` row — these
 * routes have no ParentChildGuard. Resolve the caller's tenant-scoped roles and,
 * for a parent/student-only caller, assert the resolved `studentId` is their own
 * (or their child's) record. Staff short-circuit inside `assertOwnStudentScope`
 * but still get the tenant-existence 404 below. Mirrors
 * SecondaryUniversityService's `assertOwnStudentScope` usage; kept here so
 * JssClubsService stays under the backend god-file line limit.
 */
export async function resolveOwnedStudentId(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
  suppliedStudentId?: string,
): Promise<string> {
  const roles = await resolveRestrictedRoles(prisma, userId, tenantId);
  let studentId = suppliedStudentId;
  if (!studentId) {
    if (!isParentOrStudentOnly(roles) || !roles.includes('student')) {
      throw new BadRequestException('student_id is required for staff callers');
    }
    const ownStudent = await prisma.students.findFirst({
      where: { profile_id: userId, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    if (!ownStudent) throw new NotFoundException('Student not found');
    studentId = ownStudent.id;
  }
  await assertOwnStudentScope(prisma, userId, studentId, roles, tenantId);
  const student = await prisma.students.findFirst({
    where: { id: studentId, tenant_id: tenantId, deleted_at: null },
    select: { id: true },
  });
  if (!student) throw new NotFoundException('Student not found');
  return studentId;
}
