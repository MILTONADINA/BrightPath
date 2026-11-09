import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import type { AcademicListPage } from './dto/academic-list-page.dto';
import {
  RESEARCH_PROJECT_RELATIONS,
  researchProjectReadWhere,
  shapeResearchProject,
} from './research-project-read-shape.helper';

/**
 * Newest-first keyset page of research projects. `total` is a database count
 * with the same where, so `meta.hasMore` and `meta.total` are authoritative.
 */
export async function listResearchProjectsPage(
  prisma: PrismaService,
  tenantId: string,
  scopeWhere: Prisma.research_projectsWhereInput,
  page: AcademicListPage,
) {
  // Tenant + enrollment-tenant predicate and the school scope live in ONE
  // where, so pagination and the count never see an out-of-scope row.
  const where = researchProjectReadWhere(tenantId, scopeWhere);
  const limit = Math.min(page.limit ?? 100, 100);
  const cursor = decodeCreatedAtCursor(page.after);
  const [rows, total] = await Promise.all([
    prisma.research_projects.findMany({
      where,
      include: RESEARCH_PROJECT_RELATIONS,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...createdAtCursorArgs(cursor),
    }),
    prisma.research_projects.count({ where }),
  ]);
  const result = toCursorPage(rows, limit, total);
  return {
    ...result,
    data: result.data.map((r) => shapeResearchProject(r, tenantId)),
  };
}
