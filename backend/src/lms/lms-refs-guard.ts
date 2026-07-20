import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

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
