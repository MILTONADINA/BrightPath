import { Injectable } from '@nestjs/common';
import {
  decodeListCursorId,
  encodeListCursor,
} from '../common/bound-list-cursor.helper';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';

export const OWN_RESEARCH_ENDPOINT = 'GET /university/research/mine';

/** Feature 77 FR-011: the research projects the signed-in student owns. */
@Injectable()
export class UniversityResearchMineService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    context: UniversityAuthorizationContext,
    query: { readonly limit?: number; readonly cursor?: string },
  ) {
    const { tenantId, userId } = context;
    const limit = query.limit ?? 25;
    const binding = {
      endpoint: OWN_RESEARCH_ENDPOINT,
      keyKind: 'id' as const,
      filter: { userId },
      tenantId,
      schoolIds: null,
    };
    const after = decodeListCursorId(query.cursor, binding);
    const student = await this.prisma.students.findFirst({
      where: { profile_id: userId, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    const rows = student
      ? await this.prisma.research_projects.findMany({
          where: {
            tenant_id: tenantId,
            student_program_enrollments: {
              tenant_id: tenantId,
              student_id: student.id,
            },
            ...(after ? { id: { gt: after } } : {}),
          },
          select: { id: true, title: true, status: true },
          orderBy: { id: 'asc' },
          take: limit + 1,
        })
      : [];
    const items = rows.slice(0, limit);
    return {
      items,
      pagination: 'LIVE_KEYSET' as const,
      next_cursor:
        rows.length > limit
          ? encodeListCursor(items[items.length - 1].id, binding)
          : null,
    };
  }
}
