import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { toIdCursorPage } from '../common/id-cursor-page.helper';
import { USER_INVITATIONS_V2_UNAPPLIED_OMIT } from '../common/pending-schema.helper';
import type { OnboardingListQueryDto } from './dto/list-query.dto';
import { clampListLimit, cursorArgs } from './onboarding-list-page.helper';

/**
 * One cursor page of invitations, newest first. `total` is a separate count
 * over the same where, so a truncated page is never read as the population.
 */
export async function findInvitationPage(
  prisma: PrismaService,
  where: Prisma.user_invitations_v2WhereInput,
  query: OnboardingListQueryDto,
) {
  const limit = clampListLimit(query);
  const [rows, total] = await Promise.all([
    prisma.user_invitations_v2.findMany({
      where,
      omit: {
        ...USER_INVITATIONS_V2_UNAPPLIED_OMIT,
        invitation_token: true,
      }, // SEC R65: never surface the acceptance credential
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...cursorArgs(query),
    }),
    prisma.user_invitations_v2.count({ where }),
  ]);
  return toIdCursorPage(rows, limit, total);
}
