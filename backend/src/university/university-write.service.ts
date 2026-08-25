import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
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
 * UniversityWriteService — tertiary write paths for the portal: create a
 * course offering and enroll a student into a degree program. Tenant is
 * always resolved from the caller's JWT subject via profiles (never trusted
 * from the request), and every client-supplied FK is re-asserted against the
 * caller's tenant before the write so a re-pointed id can't create a row that
 * references — or leaks — a foreign tenant's data.
 */
@Injectable()
export class UniversityWriteService {
  constructor(private readonly prisma: PrismaService) {}

  private async assertInTenant(
    model: 'courses' | 'academic_years',
    tenantId: string,
    id: string,
    label: string,
  ): Promise<void> {
    const delegate = (
      this.prisma as unknown as Record<
        string,
        { findFirst: (args: unknown) => Promise<{ id: string } | null> }
      >
    )[model];
    const row = await delegate.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!row) throw new NotFoundException(`${label} not found`);
  }

  private async assertLiveStaff(
    tenantId: string,
    id: string,
    label: string,
  ): Promise<void> {
    const row = await this.prisma.staff.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        deleted_at: null,
        employment_status: { in: ['active', 'probation', 'on_leave'] },
      },
      select: { id: true },
    });
    if (!row) throw new NotFoundException(`${label} not found`);
  }

  async createCourseOffering(
    context: UniversityAuthorizationContext,
    dto: CreateCourseOfferingDto,
  ) {
    assertTenantWideOrganizationScope(
      context.organizationScope,
      'Course offerings have no school key and require tenant-wide authority',
    );
    const { tenantId } = context;
    await this.assertInTenant('courses', tenantId, dto.course_id, 'Course');
    await this.assertInTenant(
      'academic_years',
      tenantId,
      dto.academic_year_id,
      'Academic year',
    );
    if (dto.lecturer_id)
      await this.assertLiveStaff(tenantId, dto.lecturer_id, 'Lecturer');
    return this.prisma.course_offerings.create({
      data: {
        tenant_id: tenantId,
        course_id: dto.course_id,
        academic_year_id: dto.academic_year_id,
        semester: dto.semester,
        lecturer_id: dto.lecturer_id ?? null,
        max_enrollment: dto.max_enrollment ?? null,
        current_enrollment: 0,
        venue: dto.venue?.trim() || null,
        schedule_details: dto.schedule_details?.trim() || null,
        is_active: dto.is_active ?? true,
      },
    });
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
