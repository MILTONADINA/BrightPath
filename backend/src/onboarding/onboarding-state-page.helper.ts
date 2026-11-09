import { PrismaService } from '../prisma/prisma.service';
import { toIdCursorPage } from '../common/id-cursor-page.helper';
import type { OnboardingListQueryDto } from './dto/list-query.dto';
import { clampListLimit, cursorArgs } from './onboarding-list-page.helper';

/** One cursor page of the caller's onboarding-state rows, newest first. */
export async function findOnboardingStatePage(
  prisma: PrismaService,
  userId: string,
  query: OnboardingListQueryDto,
) {
  const limit = clampListLimit(query);
  const where = { user_id: userId };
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
