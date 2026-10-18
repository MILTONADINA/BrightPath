import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from './enrollment-status';
import {
  type ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
} from '../common/organization-scope.helper';

/**
 * Students Transcript Service
 *
 * Read-only header/history data for the printable student transcript page.
 * `transcript-info` returns the student's identity + current class/stream;
 * `transcript-history` returns the per-term grade history. tenant_id is always
 * derived from the caller's JWT so a caller cannot read another tenant's data.
 */
@Injectable()
export class StudentsTranscriptService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveTenant(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) {
      throw new ForbiddenException('User not associated with a tenant');
    }
    return profile.tenant_id;
  }

  async getInfo(
    studentId: string,
    userId: string,
    organizationScope: ActorOrganizationScope,
  ) {
    const tenantId = await this.resolveTenant(userId);
    const student = await this.prisma.students.findFirst({
      where: {
        id: studentId,
        tenant_id: tenantId,
        deleted_at: null,
        ...requiredOrganizationRecordScopeWhere(organizationScope),
      },
      select: {
        first_name: true,
        middle_name: true,
        last_name: true,
        admission_number: true,
        student_enrollments: {
          where: {
            status: { in: ENROLLED_STATUSES },
            deleted_at: null,
            tenant_id: tenantId,
            class_sections: {
              is: {
                tenant_id: tenantId,
                classes: { is: { tenant_id: tenantId } },
              },
            },
          },
          orderBy: { created_at: 'desc' },
          take: 1,
          select: { class_sections: { select: { name: true } } },
        },
      },
    });
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    const section = student.student_enrollments[0]?.class_sections?.name ?? '';
    const name = [student.first_name, student.middle_name, student.last_name]
      .filter((p): p is string => !!p)
      .join(' ');
    return {
      name,
      admissionNumber: student.admission_number,
      class: section,
      stream: section,
    };
  }

  async getHistory(
    studentId: string,
    userId: string,
    organizationScope: ActorOrganizationScope,
  ) {
    const tenantId = await this.resolveTenant(userId);
    const student = await this.prisma.students.findFirst({
      where: {
        id: studentId,
        tenant_id: tenantId,
        deleted_at: null,
        ...requiredOrganizationRecordScopeWhere(organizationScope),
      },
      select: { id: true },
    });
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    return this.prisma.grades.findMany({
      where: {
        student_id: studentId,
        tenant_id: tenantId,
        deleted_at: null,
        students: { is: { tenant_id: tenantId, deleted_at: null } },
        subjects: { is: { tenant_id: tenantId } },
        terms: { is: { tenant_id: tenantId } },
        class_sections: { is: { tenant_id: tenantId } },
      },
      select: {
        id: true,
        marks_obtained: true,
        max_marks: true,
        letter_grade: true,
        points: true,
        term_id: true,
        subjects: { select: { id: true, name: true, code: true } },
        terms: { select: { id: true, name: true } },
      },
      orderBy: { created_at: 'desc' },
      take: 500,
    });
  }
}
