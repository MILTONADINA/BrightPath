import { PrismaService } from '../prisma/prisma.service';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';

interface ExamSlotCreateValues {
  tenantId: string;
  termId: string;
  courseId: string;
  examDate: Date;
  startTime: Date;
  endTime: Date;
  venue: string | null;
  invigilatorId: string | null;
}

export function createExamSlotOnce(
  prisma: PrismaService,
  value: ExamSlotCreateValues,
) {
  const { tenantId, termId, courseId, examDate, startTime, venue } = value;
  return withNaturalKeyLock(
    prisma,
    'exam-timetable-slot',
    [tenantId, termId, courseId, examDate, startTime, venue],
    async (tx) => {
      const existing = await tx.exam_timetable_slots.findFirst({
        where: {
          tenant_id: tenantId,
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
