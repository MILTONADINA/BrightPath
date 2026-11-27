import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import { profileOrganizationAuthorityWhere } from './users-profile-organization-scope.helper';
import type { ListUsersQueryDto } from './dto/list-users-query.dto';

/**
 * PII clamp for admin/directory reads of profiles. Drops `phone` and
 * `consents` (Json PII) which the user directory does not render. Applied to
 * the multi-record `findAll` (exposed to TEACHER) and, for consistency, to the
 * single-record `findOne`/`findByEmail`. Mutation paths keep the full row.
 */
export const PROFILE_DIRECTORY_SELECT = {
  id: true,
  tenant_id: true,
  organization_id: true,
  full_name: true,
  email: true,
  gender: true,
  avatar_url: true,
  status: true,
  onboarding_complete: true,
  email_verified: true,
  must_change_password: true,
  archived_at: true,
  created_at: true,
  updated_at: true,
} as const;

/**
 * GET /users page: newest first, bounded by `limit` (<= 100), continued by an
 * opaque cursor. The envelope carries `meta.total` from a separate count with
 * the same where, so the list can never be read as complete when it is capped.
 */
export async function loadUsersDirectoryPage(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope | undefined,
  query: ListUsersQueryDto,
) {
  const limit = Math.min(Math.max(query.limit ?? 100, 1), 100);
  const where: Prisma.profilesWhereInput = {
    tenant_id: tenantId,
    ...profileOrganizationAuthorityWhere(scope),
  };
  const [rows, total] = await Promise.all([
    prisma.profiles.findMany({
      where,
      select: PROFILE_DIRECTORY_SELECT,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...createdAtCursorArgs(decodeCreatedAtCursor(query.cursor)),
    }),
    prisma.profiles.count({ where }),
  ]);
  return toCursorPage(rows, limit, total);
}
