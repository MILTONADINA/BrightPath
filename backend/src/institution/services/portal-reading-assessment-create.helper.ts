import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { withNaturalKeyLock } from '../../common/natural-key-lock.helper';
import { PortalReadingAssessmentDto } from '../dto/portal-compat.dto';

export function createReadingAssessmentOnce(
  prisma: PrismaService,
  tenantId: string,
  staffId: string | null,
  studentId: string,
  assessmentDate: string,
  dto: PortalReadingAssessmentDto,
) {
  return withNaturalKeyLock(
    prisma,
    'reading-assessment',
    [tenantId, studentId, assessmentDate, dto.reading_level],
    async (tx) => {
      const where = {
        tenant_id: tenantId,
        student_id: studentId,
        // @db.Date: the client takes a Date, never a bare calendar string.
        assessment_date: new Date(assessmentDate),
        reading_level: dto.reading_level,
      };
      const existing = await tx.reading_levels.findFirst({ where });
      if (existing) return existing;
      return tx.reading_levels.create({
        data: {
          ...where,
          fluency_wpm: dto.fluency_wpm ?? null,
          accuracy_percent:
            dto.accuracy_percent === undefined
              ? null
              : new Prisma.Decimal(dto.accuracy_percent),
          assessed_by: staffId,
        },
      });
    },
  );
}
