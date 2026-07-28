import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Program Enrollments Service (academic module)
 *
 * Read-only lookup that backs the postgraduate research-project "Student"
 * dropdown. `tenant_id` is always resolved from the caller's JWT (never the
 * body), so the list only ever exposes the caller's own tenant's enrollments.
 */
@Injectable()
export class ProgramEnrollmentsService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveTenant(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) {
      throw new ForbiddenException(
        'User not found or not associated with a tenant',
      );
    }
    return profile.tenant_id;
  }

  // Selects exactly the shape the portal's ProgramEnrollment interface renders:
  // { id, registration_number, students.profiles.full_name, programs.program_name }.
  async findAll(userId: string) {
    const tenantId = await this.resolveTenant(userId);
    return this.prisma.student_program_enrollments.findMany({
      // Program enrollment rows are retained as academic history when a
      // student is soft-deleted. Exclude that relation from this operational
      // dropdown or withdrawn students remain selectable for new projects.
      where: { tenant_id: tenantId, students: { deleted_at: null } },
      select: {
        id: true,
        registration_number: true,
        students: { select: { profiles: { select: { full_name: true } } } },
        programs: { select: { program_name: true } },
      },
      orderBy: { registration_number: 'asc' },
      take: 500,
    });
  }
}
