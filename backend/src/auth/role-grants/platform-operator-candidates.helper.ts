import { callerCursorArgs } from '../../common/keyset-pagination.helper';
import type { PrismaService } from '../../prisma/prisma.service';
import type {
  PlatformOperatorCandidatesQueryDto,
  PlatformOperatorCandidatesResponseDto,
} from './dto/platform-operator-candidates.dto';
import { liveOperatorGrantRead } from './role-grant.resolver';

/**
 * Feature 36 first-school ruling 3: the profiles `issuePlatformGrant` would
 * accept as a second operator (tenant-less, live, not the caller, holding no
 * live operator grant). Listing grants nothing: the issue route decides again,
 * under its lock, so a capped exclusion read never admits a duplicate.
 */
export async function listPlatformOperatorCandidates(
  prisma: PrismaService,
  callerId: string,
  query: PlatformOperatorCandidatesQueryDto,
  now: Date = new Date(),
): Promise<PlatformOperatorCandidatesResponseDto> {
  const limit = Math.min(query.limit ?? 25, 100);
  const held = await liveOperatorGrantRead(prisma, now);
  const excluded = [
    ...new Set([callerId, ...held.rows.map((r) => r.principal_id)]),
  ];
  const rows = await prisma.profiles.findMany({
    where: {
      tenant_id: null,
      archived_at: null,
      OR: [{ status: null }, { status: 'active' }],
      id: { notIn: excluded },
    },
    select: { id: true, full_name: true },
    orderBy: { id: 'asc' },
    take: limit + 1,
    ...callerCursorArgs(query.cursor),
  });
  const page = rows.slice(0, limit);
  return {
    items: page.map((p) => ({ id: p.id, display_name: p.full_name })),
    next_cursor: rows.length > limit ? page[page.length - 1].id : null,
    pagination: 'LIVE_KEYSET',
  };
}
