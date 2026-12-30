import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { assertHeadsDepartment, HodCaller } from './hod-headship';
import {
  PENDING_MIGRATION,
  requireAppliedSchema,
} from '../common/pending-schema.helper';
import { sanitizeStoredRichContent } from '../common/rich-content-allowlist.helper';
import { governedMemberships } from '../departments/school-records/department-membership.readers';
import { governedSubjectStaffIds } from './subject-assignments/subject-assignment.readers';

/**
 * INV-CONTRACT-008: department-scoped announcements need THREE objects that the
 * applied schema does not have — `announcements.department_id`,
 * `subjects.department_id` (joined by the audience query) and the whole
 * `announcement_department_recipients` table. All three ship in the unapplied
 * 20260817021000_w008_hod_authority_and_scoping.sql.
 *
 * There is no honest degraded mode: publishing without the department scope
 * would broadcast a departmental notice to the entire tenant, and materialising
 * no recipients would silently deliver it to nobody while reporting success.
 * Both write and read therefore fail CLOSED with a 503 naming the migration,
 * instead of the opaque 500 that P2021/P2022 produced.
 */
const DEPARTMENT_ANNOUNCEMENTS = 'Department announcements';

interface HodAnnouncementInput {
  tenantId: string;
  departmentId: string;
  authorId: string;
  title: string;
  content: string;
  targetAudience: string;
}

async function recipientIds(
  tx: Prisma.TransactionClient,
  input: HodAnnouncementInput,
  departmentName: string,
  governedStaffIds: readonly string[],
) {
  // feature-62 SR-004: governed members and teachers in force, if any.
  const governed = governedStaffIds.length
    ? Prisma.sql`OR s.id IN (${Prisma.join(
        governedStaffIds.map((id) => Prisma.sql`${id}::uuid`),
      )})`
    : Prisma.empty;
  const staff =
    input.targetAudience === 'staff' || input.targetAudience === 'all';
  const students =
    input.targetAudience === 'students' || input.targetAudience === 'all';
  return tx.$queryRaw<Array<{ user_id: string }>>(Prisma.sql`
    WITH recipient_ids AS (
      SELECT ${input.authorId}::uuid AS user_id
      UNION
      SELECT s.user_id
      FROM public.staff s
      LEFT JOIN public.staff_departments sd
        ON sd.staff_id = s.id AND sd.tenant_id = ${input.tenantId}::uuid
        AND sd.left_at IS NULL
      LEFT JOIN public.staff_subject_assignments ssa
        ON ssa.staff_id = s.id AND ssa.tenant_id = ${input.tenantId}::uuid
      LEFT JOIN public.subjects ss ON ss.id = ssa.subject_id
      WHERE ${staff}
        AND s.tenant_id = ${input.tenantId}::uuid
        AND s.deleted_at IS NULL
        AND (
          sd.department_id = ${input.departmentId}::uuid
          OR ss.department_id = ${input.departmentId}::uuid
          OR s.department IN (${input.departmentId}, ${departmentName})
          OR s.id = (
            SELECT head_of_department_id FROM public.departments
            WHERE id = ${input.departmentId}::uuid
          )
          ${governed}
        )
      UNION
      SELECT st.profile_id AS user_id
      FROM public.students st
      JOIN public.student_enrollments se
        ON se.student_id = st.id AND se.tenant_id = ${input.tenantId}::uuid
        AND se.deleted_at IS NULL AND se.status IN ('enrolled', 'active', 'current')
      JOIN public.class_subjects cs
        ON cs.class_section_id = se.class_section_id
        AND cs.tenant_id = ${input.tenantId}::uuid
      JOIN public.subjects sub
        ON sub.id = cs.subject_id
        AND sub.department_id = ${input.departmentId}::uuid
      WHERE ${students}
        AND st.tenant_id = ${input.tenantId}::uuid
        AND st.deleted_at IS NULL
        AND st.profile_id IS NOT NULL
    )
    SELECT DISTINCT r.user_id
    FROM recipient_ids r
    JOIN public.users u ON u.id = r.user_id
  `);
}

export async function createDepartmentAnnouncement(
  prisma: PrismaService,
  input: HodAnnouncementInput,
  caller: HodCaller,
) {
  await assertHeadsDepartment(
    prisma,
    input.departmentId,
    input.tenantId,
    caller.userId,
    caller.roles,
    caller.roleRows,
  );
  const department = await prisma.departments.findFirst({
    where: { id: input.departmentId, tenant_id: input.tenantId },
    select: { id: true, name: true, organization_id: true },
  });
  if (!department) throw new NotFoundException('Department not found');
  if (!department.organization_id) {
    throw new ForbiddenException(
      'Department organization ownership cannot be established',
    );
  }

  return requireAppliedSchema(
    DEPARTMENT_ANNOUNCEMENTS,
    PENDING_MIGRATION.HOD_AUTHORITY_AND_SCOPING,
    () =>
      prisma.$transaction(async (tx) => {
        const members = await governedMemberships(tx, {
          tenantId: input.tenantId,
          departmentId: department.id,
        });
        const teachers = await governedSubjectStaffIds(
          tx,
          input.tenantId,
          department.id,
        );
        const recipients = await recipientIds(tx, input, department.name, [
          ...new Set([...members.map((m) => m.staff_id), ...teachers]),
        ]);
        const announcement = await tx.announcements.create({
          data: {
            tenant_id: input.tenantId,
            department_id: department.id,
            organization_id: department.organization_id,
            author_id: input.authorId,
            title: input.title,
            // feature-09 FR-025: the shared allowlisted versioned sanitizer.
            content: sanitizeStoredRichContent(input.content),
            target_audience: input.targetAudience,
            is_published: true,
            publish_at: new Date(),
          },
        });
        if (recipients.length) {
          await tx.announcement_department_recipients.createMany({
            data: recipients.map(({ user_id }) => ({
              tenant_id: input.tenantId,
              announcement_id: announcement.id,
              user_id,
            })),
            skipDuplicates: true,
          });
        }
        return announcement;
      }),
  );
}

export async function listDepartmentAnnouncements(
  prisma: PrismaService,
  departmentId: string,
  authorId: string,
  tenantId: string,
  caller: HodCaller,
) {
  await assertHeadsDepartment(
    prisma,
    departmentId,
    tenantId,
    caller.userId,
    caller.roles,
    caller.roleRows,
  );
  return requireAppliedSchema(
    DEPARTMENT_ANNOUNCEMENTS,
    PENDING_MIGRATION.HOD_AUTHORITY_AND_SCOPING,
    () =>
      prisma.announcements.findMany({
        where: {
          tenant_id: tenantId,
          department_id: departmentId,
          author_id: authorId,
        },
        orderBy: { created_at: 'desc' },
        take: 20,
      }),
  );
}
