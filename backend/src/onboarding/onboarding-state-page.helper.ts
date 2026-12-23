import { PrismaService } from '../prisma/prisma.service';
import { toIdCursorPage } from '../common/id-cursor-page.helper';
import type { OnboardingListQueryDto } from './dto/list-query.dto';
import { clampListLimit, cursorArgs } from './onboarding-list-page.helper';
import { ownTenantFilter } from './onboarding-state-adoption.helper';

/**
 * Who is reading: the authenticated subject and the session's tenant, never a
 * request value. INV-TENANCY-001: every read below states that tenant, so a row
 * of another tenant is not this session's. The caller's own row with no tenant
 * is, as feature-37 FR-004.a says (never for an impersonated session).
 *
 * PROVISIONAL: a session with no tenant owns no row, so no query is sent (an
 * `undefined` filter is dropped by Prisma and would span every tenant).
 */
export interface SessionScope {
  sub: string;
  tenant_id?: string | null;
  impersonationSessionId?: string;
}

/** The caller's newest unfinished onboarding row in the session tenant. */
export async function findIncompleteOnboardingState(
  prisma: PrismaService,
  scope: SessionScope,
) {
  if (!scope.tenant_id) return null;
  return prisma.onboarding_state.findFirst({
    where: {
      user_id: scope.sub,
      ...ownTenantFilter(scope.tenant_id, scope.impersonationSessionId),
      completed_at: null,
    },
    orderBy: { created_at: 'desc' },
  });
}

/** One cursor page of the caller's onboarding-state rows, newest first. */
export async function findOnboardingStatePage(
  prisma: PrismaService,
  scope: SessionScope,
  query: OnboardingListQueryDto,
) {
  const limit = clampListLimit(query);
  if (!scope.tenant_id) return toIdCursorPage([], limit, 0);
  const where = {
    user_id: scope.sub,
    ...ownTenantFilter(scope.tenant_id, scope.impersonationSessionId),
  };
  // The database positions a cursor row without applying `where`, so a cursor
  // outside this scope must answer exactly like an id that names no row.
  if (
    query.cursor &&
    !(await prisma.onboarding_state.findFirst({
      where: { ...where, id: query.cursor },
      select: { id: true },
    }))
  ) {
    const total = await prisma.onboarding_state.count({ where });
    return toIdCursorPage([], limit, total);
  }
  const [rows, total] = await Promise.all([
    prisma.onboarding_state.findMany({
      where,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...cursorArgs(query),
    }),
    prisma.onboarding_state.count({ where }),
  ]);
  return toIdCursorPage(rows, limit, total);
}
