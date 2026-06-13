import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

// Roles allowed to manage ANY assignment in the tenant. A plain teacher may
// only manage assignments they created.
const PRIVILEGED_ASSIGNMENT_ROLES = [
  'admin',
  'school_admin',
  'principal',
  'owner',
  'hod',
  'exam_officer',
];

/**
 * Object-level authz for assignment mutations: a non-privileged caller (plain
 * teacher) may only mutate assignments they created. Privileged roles manage
 * any. Throws ForbiddenException on a foreign-owned assignment.
 */
export function assertAssignmentMutator(
  createdBy: string | null,
  userId?: string,
  roles?: string[],
): void {
  const privileged = (roles ?? []).some((r) =>
    PRIVILEGED_ASSIGNMENT_ROLES.includes(r),
  );
  if (userId && !privileged && createdBy !== userId) {
    throw new ForbiddenException('You can only modify your own assignments');
  }
}

/**
 * R10-06: Tenant guard for the client-supplied assignment FK columns.
 *
 * lms_assignments.create/update write course_id, class_id (aliased
 * class_section_id on the DTO) and subject_id straight from the request body.
 * The Prisma DB role bypasses RLS, so a bare FK only needs to exist in SOME
 * tenant — a tenant-A teacher could otherwise point an assignment at tenant B's
 * course/class/subject, and the later findAll/findOne include:{courses,classes}
 * join would render that foreign tenant's records. Confirm every referenced FK
 * belongs to the caller's already-trusted tenant (403 on a foreign reference)
 * BEFORE the write — on the UPDATE path too, since re-pointing an owned row at a
 * foreign FK is the same hole. Mirrors assessment-tenant-guard.
 */
export async function assertAssignmentRefsInTenant(
  prisma: PrismaService,
  tenantId: string,
  refs: {
    course_id?: string | null;
    class_id?: string | null;
    subject_id?: string | null;
  },
): Promise<void> {
  await assertRefOwned('course', refs.course_id, (id) =>
    prisma.courses.findFirst({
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
  await assertRefOwned('subject', refs.subject_id, (id) =>
    prisma.subjects.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    }),
  );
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
