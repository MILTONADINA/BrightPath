import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProgramEnrollmentDto } from './dto/university-write.dto';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';

/**
 * UniversityWriteService — the tertiary write path for the portal: enroll a student into a degree program. Tenant is
 * always resolved from the caller's JWT subject via profiles (never trusted
 * from the request), and every client-supplied FK is re-asserted against the
 * caller's tenant before the write so a re-pointed id can't create a row that
 * references — or leaks — a foreign tenant's data.
 */
@Injectable()
export class UniversityWriteService {
  constructor(private readonly prisma: PrismaService) {}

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
