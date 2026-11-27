import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { exhaustAssignmentCursorPages } from './assignment-complete-read.helper';
import {
  LMS_ASSIGNMENT_METADATA_SELECT,
  requireAssignmentMetadataSchema,
} from './assignment-pending-schema.helper';

/** Complete, tenant-scoped assignment feed for one guard-authorized child. */
export async function listParentChildAssignments(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
) {
  const rows = await requireAssignmentMetadataSchema(() =>
    exhaustAssignmentCursorPages(
      (page) =>
        prisma.lms_assignments.findMany({
          // prisma-scan-allow-unbounded: `...page` supplies take:1000 plus a
          // stable id cursor; the ceilinged completeness pager owns exhaustion.
          where: {
            tenant_id: tenantId,
            is_published: true,
            classes: {
              is: {
                class_sections: {
                  some: {
                    tenant_id: tenantId,
                    student_enrollments: {
                      some: {
                        tenant_id: tenantId,
                        student_id: studentId,
                        status: { in: ENROLLED_STATUSES },
                        deleted_at: null,
                      },
                    },
                  },
                },
              },
            },
          },
          select: {
            ...LMS_ASSIGNMENT_METADATA_SELECT,
            courses: true,
            classes: true,
            terms: true,
            assignment_submissions: {
              where: { tenant_id: tenantId, student_id: studentId },
              take: 1,
            },
          },
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
          ...page,
        }),
      (row) =>
        Number(Boolean(row.courses)) +
        Number(Boolean(row.classes)) +
        row.assignment_submissions.length,
    ),
  );
  return rows.map(({ assignment_submissions, ...assignment }) => ({
    ...assignment,
    status: assignment.is_published ? 'published' : 'draft',
    my_submission: assignment_submissions[0] ?? null,
  }));
}
