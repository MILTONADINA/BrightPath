import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  decodeListCursorId,
  encodeListCursor,
} from '../common/bound-list-cursor.helper';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import {
  thesisSelect,
  thesisView,
  type ThesisRow,
} from './university-thesis-sql.helper';

export const THESIS_LIST_ENDPOINT = 'GET /university/dvc/thesis';
export const THESIS_PENDING_ENDPOINT = 'GET /university/dvc/pending/thesis';

/** Feature 77 FR-025: the thesis list, one keyset page at a time. */
@Injectable()
export class UniversityThesisPageService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    context: UniversityAuthorizationContext,
    query: { readonly limit?: number; readonly cursor?: string },
    pendingOnly = false,
  ) {
    const { tenantId, organizationScope: scope } = context;
    const limit = query.limit ?? 25;
    const binding = {
      endpoint: pendingOnly ? THESIS_PENDING_ENDPOINT : THESIS_LIST_ENDPOINT,
      keyKind: 'id' as const,
      filter: {},
      tenantId,
      schoolIds: scope.tenantWide ? null : scope.organizationIds,
    };
    const last = decodeListCursorId(query.cursor, binding);
    // The cursor names the last thesis; the seek starts strictly after it.
    const after = last
      ? Prisma.sql`AND (latest.created_at, p.id) < (
          SELECT c.created_at, c.project_id
          FROM public.research_thesis_submissions c
          WHERE c.tenant_id = ${tenantId}::uuid AND c.project_id = ${last}::uuid
          ORDER BY c.version DESC LIMIT 1)`
      : Prisma.empty;
    const rows = await this.prisma.$queryRaw<ThesisRow[]>(
      thesisSelect(
        { tenantId, scope, pendingOnly },
        Prisma.sql`LIMIT ${limit + 1}`,
        after,
      ),
    );
    const page = rows.slice(0, limit);
    return {
      items: page.map(thesisView),
      pagination: 'LIVE_KEYSET' as const,
      next_cursor:
        rows.length > limit
          ? encodeListCursor(page[page.length - 1].project_id, binding)
          : null,
    };
  }
}
