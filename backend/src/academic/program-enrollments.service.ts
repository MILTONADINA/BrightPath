import { Injectable, ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { resolveActorCapabilityOrganizationScope } from '../common/organization-scope.helper';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import type { AcademicListPage } from './dto/academic-list-page.dto';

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
  async findAll(userId: string, page: AcademicListPage = {}) {
    const tenantId = await this.resolveTenant(userId);
    const scope = await resolveActorCapabilityOrganizationScope(
      this.prisma,
      tenantId,
      userId,
      PROGRAM_ENROLLMENT_READ_ROLES,
    );
    const organizationFilter = scope.tenantWide
      ? {}
      : { organization_id: { in: scope.organizationIds } };
    const where: Prisma.student_program_enrollmentsWhereInput = {
      tenant_id: tenantId,
      // Program enrollment rows are retained as academic history when a
      // student is soft-deleted. Exclude that relation from this operational
      // dropdown or withdrawn students remain selectable for new projects.
      students: { deleted_at: null, ...organizationFilter },
      programs: organizationFilter,
    };
    const limit = Math.min(page.limit ?? 100, 100);
    const cursor = decodeCreatedAtCursor(page.after);
    const [rows, total] = await Promise.all([
      this.prisma.student_program_enrollments.findMany({
        where,
        select: {
          id: true,
          registration_number: true,
          created_at: true,
          students: {
            select: {
              organization_id: true,
              profiles: { select: { full_name: true } },
            },
          },
          programs: {
            select: { organization_id: true, program_name: true },
          },
        },
        orderBy: [{ registration_number: 'asc' }, { id: 'asc' }],
        take: limit + 1,
        ...createdAtCursorArgs(cursor),
      }),
      this.prisma.student_program_enrollments.count({ where }),
    ]);
    const result = toCursorPage(rows, limit, total);
    // The organization-equality check is a row-level comparison Prisma cannot
    // express, so it runs after the page is cut. Excluded rows still count in
    // `total` and the cursor still advances past them, so hasMore stays exact.
    return {
      ...result,
      data: result.data
        .filter(
          (row) =>
            row.students.organization_id === row.programs.organization_id,
        )
        .map((row) => ({
          id: row.id,
          registration_number: row.registration_number,
          students: { profiles: row.students.profiles },
          programs: { program_name: row.programs.program_name },
        })),
    };
  }
}
