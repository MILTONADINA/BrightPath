import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  compoundKeysetPage,
  inKeysetOrder,
  prismaWhereSql,
  type CompoundBinding,
  type CompoundKeysetRow,
} from '../common/compound-keyset-page.helper';
import { USER_INVITATIONS_V2_UNAPPLIED_OMIT } from '../common/pending-schema.helper';
import type { OnboardingListQueryDto } from './dto/list-query.dto';
import { clampListLimit } from './onboarding-list-page.helper';
import { invitationVersion } from './invitation-revoke.helper';

/** Filter columns the invitation list can set (tenant, school partition, status). */
const INVITATION_COLUMNS = ['tenant_id', 'organization_id', 'status'] as const;

/**
 * One LIVE_KEYSET page of invitations, `created_at DESC, id DESC` (the order
 * invitations had on dev). The seek runs in PostgreSQL on the exact
 * microsecond value; rows are hydrated through Prisma in keyset order. `total`
 * is a separate count over the same where, so a truncated page is never read
 * as the population. Each row carries `version` (feature 96 compare-and-set).
 */
export async function findInvitationPage(
  prisma: PrismaService,
  where: Prisma.user_invitations_v2WhereInput,
  query: OnboardingListQueryDto,
  partition: { tenantId: string; schoolIds: readonly string[] | null },
) {
  const limit = clampListLimit(query);
  const binding: CompoundBinding = {
    endpoint: 'GET /invitations',
    keyKind: 'timestamp-id',
    filter: { where, order: 'created_at:desc,id:desc' },
    ...partition,
  };
  const page = await compoundKeysetPage(
    (sql) => prisma.$queryRaw<CompoundKeysetRow[]>(sql),
    {
      binding,
      after: query.cursor,
      limit,
      from: Prisma.sql`public.user_invitations_v2 t`,
      where: prismaWhereSql(where, INVITATION_COLUMNS),
      sortColumn: Prisma.sql`t.created_at`,
    },
  );
  const [hydrated, total] = await Promise.all([
    prisma.user_invitations_v2.findMany({
      where: { id: { in: page.rows.map((row) => row.id) } },
      omit: {
        ...USER_INVITATIONS_V2_UNAPPLIED_OMIT,
        invitation_token: true,
      }, // SEC R65: never surface the acceptance credential
    }),
    prisma.user_invitations_v2.count({ where }),
  ]);
  // Feature 96 FR-008: each row carries the CAS version the revoke/re-issue
  // actions send back as base_version (same tenant + school where as above).
  const versioned = inKeysetOrder(page.rows, hydrated).map((row) => ({
    ...row,
    version: invitationVersion(row.updated_at),
  }));
  return {
    data: versioned,
    meta: {
      total,
      limit,
      hasMore: page.hasMore,
      pagination: 'LIVE_KEYSET' as const,
      nextCursor: page.nextCursor,
    },
  };
}
