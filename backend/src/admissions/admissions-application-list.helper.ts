import { PrismaService } from '../prisma/prisma.service';
import {
  badCursor,
  clampLimit,
  deriveDisplayState,
  evidenceChangedSinceReview,
  isUuid,
  loadApplicationSignals,
} from './admissions-application-query-helper';
import {
  AdmissionsApplicationQueuePageDto,
  AdmissionsListApplicationsQueryDto,
} from './dto/list-applications.query.dto';

/**
 * AdmissionsApplicationQueryService.list after its capability assertion: the
 * keyset page of one school's applications, predicated on tenant_id AND
 * organization_id.
 */
export async function listApplicationPage(
  prisma: PrismaService,
  tenantId: string,
  org: string,
  query: AdmissionsListApplicationsQueryDto,
): Promise<AdmissionsApplicationQueuePageDto> {
  const limit = clampLimit(query.limit);
  const where = { tenant_id: tenantId, organization_id: org };
  if (query.cursor) {
    const known = isUuid(query.cursor)
      ? await prisma.admission_applications.findFirst({
          where: { ...where, id: query.cursor },
          select: { id: true },
        })
      : null;
    if (!known) throw badCursor();
  }
  const rows = await prisma.admission_applications.findMany({
    where: { ...where, ...(query.state ? { state: query.state } : {}) },
    orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
    take: limit + 1,
    ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
  });
  const hasMore = rows.length > limit;
  const page = rows.slice(0, limit);
  const ids = page.map((row) => row.id);
  const signals = await loadApplicationSignals(prisma, tenantId, org, ids);
  const data = page.map((row) => {
    const s = signals.get(row.id)!;
    return {
      id: row.id,
      organization_id: row.organization_id,
      state: row.state,
      version: row.version,
      display_state: deriveDisplayState(row.state, s),
      evidence_changed_since_review: evidenceChangedSinceReview(s),
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  });
  const nextCursor = hasMore ? (page.at(-1)?.id ?? null) : null;
  return { data, meta: { limit, hasMore, nextCursor } };
}
