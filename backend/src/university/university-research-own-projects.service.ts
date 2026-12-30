import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import {
  OWN_PROJECT_PAGE_DEFAULT,
  type UniversityResearchOwnProjectPageDto,
  type UniversityResearchOwnProjectsQueryDto,
} from './dto/university-research-own-projects.dto';

/**
 * Feature 77 FR-032: the projects of the caller's own student record. The
 * student is resolved from the session subject, never from client input; the
 * tenant and, for a school-scoped caller, the programme's school bound the
 * read, the same scope the submit route enforces (FR-022).
 */
@Injectable()
export class UniversityResearchOwnProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    context: UniversityAuthorizationContext,
    query: UniversityResearchOwnProjectsQueryDto,
  ): Promise<UniversityResearchOwnProjectPageDto> {
    const { tenantId, userId, organizationScope } = context;
    const limit = query.limit ?? OWN_PROJECT_PAGE_DEFAULT;
    const student = await this.prisma.students.findFirst({
      where: { profile_id: userId, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    if (!student)
      return {
        items: [],
        limit,
        next_cursor: null,
        pagination: 'LIVE_KEYSET',
      };
    const school = organizationScope.tenantWide
      ? {}
      : { organization_id: { in: [...organizationScope.organizationIds] } };
    const rows = await this.prisma.research_projects.findMany({
      where: {
        tenant_id: tenantId,
        ...(query.cursor ? { id: { gt: query.cursor } } : {}),
        student_program_enrollments: {
          is: {
            tenant_id: tenantId,
            student_id: student.id,
            programs: { is: { tenant_id: tenantId, ...school } },
          },
        },
      },
      select: { id: true, title: true },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    const items = rows.slice(0, limit);
    return {
      items,
      limit,
      next_cursor: rows.length > limit ? items[items.length - 1].id : null,
      pagination: 'LIVE_KEYSET',
    };
  }
}
