import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ProvenNoEffectConflict } from '../common/errors/proven-no-effect-conflict.exception';
import {
  CreateCourseOfferingDto,
  CreateProgramEnrollmentDto,
} from './dto/university-write.dto';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import {
  assertScopeCoversOrganization,
  assertTenantWideOrganizationScope,
} from '../common/organization-scope.helper';

/**
 * UniversityWriteService — tertiary write paths for the portal: refuse a
 * course offering whose school is unknown, and enroll a student into a degree program. Tenant is
 * always resolved from the caller's JWT subject via profiles (never trusted
 * from the request), and every client-supplied FK is re-asserted against the
 * caller's tenant before the write so a re-pointed id can't create a row that
 * references — or leaks — a foreign tenant's data.
 */
@Injectable()
export class UniversityWriteService {
  constructor(private readonly prisma: PrismaService) {}

  private async assertCourseInTenant(
    tenantId: string,
    id: string,
  ): Promise<void> {
    const row = await this.prisma.courses.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!row) throw new NotFoundException('Course not found');
  }

  /**
   * Feature 89 FR-021.6 (PROVISIONAL): the offering's school comes from the
   * course's department. No column links a course to one, so every course is
   * refused and nothing is written.
   */
  async createCourseOffering(
    context: UniversityAuthorizationContext,
    dto: CreateCourseOfferingDto,
  ): Promise<never> {
    assertTenantWideOrganizationScope(
      context.organizationScope,
      'Course offerings have no school key and require tenant-wide authority',
    );
    await this.assertCourseInTenant(context.tenantId, dto.course_id);
    throw new ProvenNoEffectConflict(
      'COURSE_HAS_NO_DEPARTMENT',
      'This course has no department, so its school is not known. The offering was not created.',
    );
  }

  async createEnrollment(
    context: UniversityAuthorizationContext,
    dto: CreateProgramEnrollmentDto,
  ) {
    const { tenantId } = context;
    const student = await this.prisma.students.findFirst({
      where: {
        id: dto.student_id,
        tenant_id: tenantId,
        deleted_at: null,
        current_status: { in: ['active', 'enrolled'] },
      },
      select: { id: true, organization_id: true },
    });
    if (!student) throw new NotFoundException('Student not found');
    assertScopeCoversOrganization(
      context.organizationScope,
      student.organization_id,
      'that student organization',
    );
    const program = await this.prisma.programs.findFirst({
      where: {
        id: dto.program_id,
        tenant_id: tenantId,
        organization_id: student.organization_id,
      },
      select: { id: true, organization_id: true },
    });
    if (!program) throw new NotFoundException('Program not found');
    const registrationNumber = dto.registration_number.trim();
    const existing = await this.prisma.student_program_enrollments.findFirst({
      where: { tenant_id: tenantId, registration_number: registrationNumber },
      select: { id: true },
    });
    if (existing)
      throw new ConflictException(
        `Registration number ${registrationNumber} already exists`,
      );
    const created = await this.prisma.student_program_enrollments.create({
      data: {
        tenant_id: tenantId,
        student_id: dto.student_id,
        program_id: dto.program_id,
        admission_year: dto.admission_year,
        expected_completion_year: dto.expected_completion_year,
        registration_number: registrationNumber,
        current_year_level: dto.current_year_level ?? 1,
        current_semester: dto.current_semester ?? 1,
        status: dto.status ?? 'active',
      },
    });
    return {
      ...created,
      cumulative_gpa:
        created.cumulative_gpa == null ? null : Number(created.cumulative_gpa),
    };
  }
}
