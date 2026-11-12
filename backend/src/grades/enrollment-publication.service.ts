import {
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { assertStudentCourseEnrollmentScope } from '../academic/student-course-enrollment-scope.helper';
import { PublishEnrollmentDto } from './dto/enrollment-publication.dto';

const PUBLICATION_SELECT = {
  id: true,
  grade: true,
  published_at: true,
  publish_intent_id: true,
} as const;

/**
 * FR-007 (BP-BLUEPRINT-0582-001): a course result enters a GPA projection only once it
 * is published. Publication is one-way and recorded in the same transaction as its
 * audit row. School scope (ADR-006) is checked before the row is read or written.
 */
@Injectable()
export class EnrollmentPublicationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async publish(
    tenantId: string,
    userId: string,
    roles: readonly string[],
    enrollmentId: string,
    dto: PublishEnrollmentDto,
  ) {
    await assertStudentCourseEnrollmentScope(
      this.prisma,
      tenantId,
      userId,
      enrollmentId,
      roles,
    );
    const row = await this.prisma.student_course_enrollments.findFirst({
      where: { id: enrollmentId, tenant_id: tenantId },
      select: PUBLICATION_SELECT,
    });
    if (!row) throw new NotFoundException('Course enrollment not found');
    if (!row.grade) {
      throw new UnprocessableEntityException({
        code: 'GRADES.ENROLLMENT.NO_GRADE',
        message: 'A course result without a grade cannot be published',
      });
    }
    // Already published: the stored state is returned and nothing is written.
    if (row.published_at) return row;

    return this.prisma.$transaction(async (tx) => {
      const claimed = await tx.student_course_enrollments.updateMany({
        where: { id: enrollmentId, tenant_id: tenantId, published_at: null },
        data: {
          published_at: new Date(),
          published_by: userId,
          publish_intent_id: dto.intent_id,
        },
      });
      const updated = await tx.student_course_enrollments.findFirst({
        where: { id: enrollmentId, tenant_id: tenantId },
        select: PUBLICATION_SELECT,
      });
      if (claimed.count === 1) {
        await this.audit.logAwait(
          {
            tenantId,
            userId,
            action: 'UPDATE',
            resourceType: 'StudentCourseEnrollment',
            resourceId: enrollmentId,
            changes: { operation: 'publish', intent_id: dto.intent_id },
          },
          { tx },
        );
      }
      return updated;
    });
  }
}
