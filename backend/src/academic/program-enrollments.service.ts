import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { IdKeysetQueryDto } from '../common/dto/id-keyset-query.dto';
import {
  emptyAcademicPage,
  findAcademicIdPage,
} from './academic-id-page.helper';
import { resolveActorCapabilityOrganizationScope } from '../common/organization-scope.helper';

const PROGRAM_ENROLLMENT_READ_ROLES = [
  'admin',
  'principal',
  'hod',
  'teacher',
] as const;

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
  async findAll(userId: string, query?: IdKeysetQueryDto) {
    const tenantId = await this.resolveTenant(userId);
    const scope = await resolveActorCapabilityOrganizationScope(
      this.prisma,
      tenantId,
      userId,
      PROGRAM_ENROLLMENT_READ_ROLES,
    );
    // A program enrollment is only selectable when the student and the program
    // belong to the SAME school. Prisma cannot compare two columns, so the
    // equality is expressed as one `{student school = program school}` branch
    // per school in scope. It is part of the page query and of the count, so
    // `meta.total` and `hasMore` describe the rows actually returned.
    const schoolIds = scope.tenantWide
      ? (
          await this.prisma.organizations.findMany({
            where: { tenant_id: tenantId },
            select: { id: true },
          })
        ).map(({ id }) => id)
      : scope.organizationIds;
    if (schoolIds.length === 0) return emptyAcademicPage<never>(query);
    return findAcademicIdPage({
      // Program enrollment rows are retained as academic history when a
      // student is soft-deleted. Exclude that relation from this operational
      // dropdown or withdrawn students remain selectable for new projects.
      where: {
        tenant_id: tenantId,
        students: { deleted_at: null },
        OR: schoolIds.map((id) => ({
          students: { organization_id: id },
          programs: { organization_id: id },
        })),
      },
      query,
      find: (args) =>
        this.prisma.student_program_enrollments.findMany({
          ...args,
          select: {
            id: true,
            registration_number: true,
            students: { select: { profiles: { select: { full_name: true } } } },
            programs: { select: { program_name: true } },
          },
        }),
      count: (where) =>
        this.prisma.student_program_enrollments.count({ where }),
    });
  }
}
