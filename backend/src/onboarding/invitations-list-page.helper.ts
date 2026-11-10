import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { toIdCursorPage } from '../common/id-cursor-page.helper';
import { readListSnapshot, scopeDigest } from '../common/list-snapshot.helper';
import { USER_INVITATIONS_V2_UNAPPLIED_OMIT } from '../common/pending-schema.helper';
import type { OnboardingListQueryDto } from './dto/list-query.dto';
import { clampListLimit, cursorArgs } from './onboarding-list-page.helper';

/**
 * One cursor page of invitations, newest first. `total` is a separate count
 * over the same where, so a truncated page is never read as the population.
 * US-52.1 / FR-001 / FR-002: rows and the cohort count share one snapshot.
 */
export async function findInvitationPage(
  prisma: PrismaService,
  where: Prisma.user_invitations_v2WhereInput,
  query: OnboardingListQueryDto,
) {
  const limit = clampListLimit(query);
  const { value, as_of } = await readListSnapshot(prisma, async (tx) => {
    const [rows, count] = await Promise.all([
      tx.user_invitations_v2.findMany({
        where,
        omit: {
          ...USER_INVITATIONS_V2_UNAPPLIED_OMIT,
          invitation_token: true,
        }, // SEC R65: never surface the acceptance credential
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: limit + 1,
        ...cursorArgs(query),
      }),
      tx.user_invitations_v2.count({ where }),
    ]);
    return { rows, count };
  });
  const page = toIdCursorPage(value.rows, limit, value.count);
  return {
    ...page,
    meta: {
      ...page.meta,
      cohort_total: value.count,
      page_count: page.data.length,
      completeness: 'SNAPSHOT' as const,
      as_of,
      scope_digest: scopeDigest({ where }),
    },
  };
}
