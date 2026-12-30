import { PrismaService } from '../prisma/prisma.service';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';

interface ExamSlotCreateValues {
  tenantId: string;
  organizationId: string;
  termId: string;
  courseId: string;
  examDate: Date;
  startTime: Date;
  endTime: Date;
  venue: string | null;
  invigilatorId: string | null;
}

/**
 * The natural key carries the school: a re-submit is deduplicated only
 * against the SAME school's slot, never answered with a sibling school's row.
 */
export function createExamSlotOnce(
  prisma: PrismaService,
  value: ExamSlotCreateValues,
) {
  const { tenantId, organizationId, termId, courseId, examDate } = value;
  const { startTime, venue } = value;
  return withNaturalKeyLock(
    prisma,
    'exam-timetable-slot',
    [tenantId, organizationId, termId, courseId, examDate, startTime, venue],
    async (tx) => {
      const existing = await tx.exam_timetable_slots.findFirst({
        where: {
          tenant_id: tenantId,
          organization_id: organizationId,
          term_id: termId,
          course_id: courseId,
          exam_date: examDate,
          start_time: startTime,
          venue,
          deleted_at: null,
        },
      });
      if (existing) return existing;
      return tx.exam_timetable_slots.create({
        data: {
          tenant_id: tenantId,
          organization_id: organizationId,
          term_id: termId,
          course_id: courseId,
          exam_date: examDate,
          start_time: startTime,
          end_time: value.endTime,
          venue,
          invigilator_id: value.invigilatorId,
        },
      });
    },
  );
}
