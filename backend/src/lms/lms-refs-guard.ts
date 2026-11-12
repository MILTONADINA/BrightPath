import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { expandRoleImplications, normalizeRole } from '../auth/app-roles';
import {
  type ActorRoleRow,
  roleRowsAuthorizingCapabilities,
  rolesEffectiveInOrganization,
} from '../common/organization-scope.helper';

export interface AuthorizedLmsRefs {
  organizationId: string | null;
  effectiveRoles: string[];
  courseId: string | null;
}

interface LmsRefs {
  course_id?: string | null;
  course_offering_id?: string | null;
  subject_id?: string | null;
  class_id?: string | null;
}

/**
 * R67: Tenant guard for the client-supplied LMS FK columns
 * (course / course_offering / subject / class).
 *
 * The Prisma DB role bypasses RLS, so a bare FK constraint only proves the
 * referenced row exists in SOME tenant — not the caller's. A tenant-A teacher
 * could otherwise POST an LMS material/assignment pointing course_id/
 * subject_id/class_id/course_offering_id at tenant B's rows; the later
 * include:{courses,classes,...} join on a GET would then render that foreign
 * tenant's records (cross-tenant leak), and the write breaks tenant isolation.
 *
 * Confirm every supplied FK belongs to the caller's already-trusted tenant
 * (403 on a foreign reference) BEFORE the write — on the UPDATE path too, since
 * re-pointing an owned row at a foreign FK is the same hole. Mirrors
 * assertAssignmentRefsInTenant but also covers course_offering_id, which the
 * /lms path uses and the /assignments DTO does not.
 */
export async function assertLmsRefsInTenant(
  prisma: PrismaService,
  tenantId: string,
  refs: {
    course_id?: string | null;
    course_offering_id?: string | null;
    subject_id?: string | null;
    class_id?: string | null;
  },
): Promise<void> {
  await assertRefOwned('course', refs.course_id, (id) =>
    prisma.courses.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    }),
  );
  await assertRefOwned('course offering', refs.course_offering_id, (id) =>
    prisma.course_offerings.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    }),
  );
  await assertRefOwned('subject', refs.subject_id, (id) =>
    prisma.subjects.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    }),
  );
  await assertRefOwned('class', refs.class_id, (id) =>
    prisma.classes.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    }),
  );
}

/**
 * Validate every supplied reference and bind the route-authorizing role rows
 * to the target school. A course/offering has no organization column, so a
 * target with no class or department-bound subject is tenant-wide and requires
 * an explicit NULL-organization role row.
 */
export async function authorizeLmsRefs(
  prisma: PrismaService,
  tenantId: string,
  refs: LmsRefs,
  authorizedRoleRows: readonly ActorRoleRow[],
  capabilityRoles: readonly string[],
  options: { crossSchoolError?: () => Error } = {},
): Promise<AuthorizedLmsRefs> {
  const [course, offering, subject, klass] = await Promise.all([
    refs.course_id
      ? prisma.courses.findFirst({
          where: { id: refs.course_id, tenant_id: tenantId },
          select: { id: true },
        })
      : null,
    refs.course_offering_id
      ? prisma.course_offerings.findFirst({
          where: { id: refs.course_offering_id, tenant_id: tenantId },
          select: { id: true, course_id: true },
        })
      : null,
    refs.subject_id
      ? prisma.subjects.findFirst({
          where: { id: refs.subject_id, tenant_id: tenantId },
          select: {
            id: true,
            departments: { select: { organization_id: true } },
          },
        })
      : null,
    refs.class_id
      ? prisma.classes.findFirst({
          where: { id: refs.class_id, tenant_id: tenantId },
          select: { id: true, organization_id: true },
        })
      : null,
  ]);

  if (refs.course_id && !course) foreignRef('course');
  if (refs.course_offering_id && !offering) foreignRef('course offering');
  if (refs.subject_id && !subject) foreignRef('subject');
  if (refs.class_id && !klass) foreignRef('class');
  if (course && offering && offering.course_id !== course.id) {
    throw new ForbiddenException(
      'The referenced course offering does not belong to that course',
    );
  }

  const classOrganization = klass?.organization_id ?? null;
  const subjectOrganization = subject?.departments?.organization_id ?? null;
  if (
    classOrganization &&
    subjectOrganization &&
    classOrganization !== subjectOrganization
  ) {
    throw (
      options.crossSchoolError?.() ??
      new ForbiddenException(
        'The referenced class and subject belong to different schools',
      )
    );
  }
  const organizationId = classOrganization ?? subjectOrganization;
  const routeRows = roleRowsAuthorizingCapabilities(
    authorizedRoleRows,
    capabilityRoles,
  );
  const normalized = rolesEffectiveInOrganization(routeRows, organizationId)
    .map((role) => normalizeRole(role))
    .filter((role): role is NonNullable<typeof role> => role !== null);
  const effectiveRoles = [...new Set(expandRoleImplications(normalized))];
  if (effectiveRoles.length === 0) {
    throw new ForbiddenException(
      'No route-authorizing role row applies in the target school',
    );
  }
  return {
    organizationId,
    effectiveRoles,
    courseId: course?.id ?? offering?.course_id ?? null,
  };
}

function foreignRef(label: string): never {
  throw new ForbiddenException(`The referenced ${label} is not in your tenant`);
}

async function assertRefOwned(
  label: string,
  id: string | null | undefined,
  lookup: (id: string) => Promise<{ id: string } | null>,
): Promise<void> {
  if (!id) return;
  const owned = await lookup(id);
  if (!owned) {
    throw new ForbiddenException(
      `The referenced ${label} is not in your tenant`,
    );
  }
}
