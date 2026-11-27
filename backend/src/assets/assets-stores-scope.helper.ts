import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { assertSafeIdentifier } from '../common/safe-sql-identifier.helper';
import {
  type ActorOrganizationScope,
  resolveActorCapabilityOrganizationScope,
} from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';

export const STORE_CAPABILITY_ROLES = ['admin', 'store_keeper'] as const;

export interface StoreActorContext {
  tenantId: string;
  scope: ActorOrganizationScope;
}

export async function resolveStoreActorContext(
  prisma: PrismaService,
  userId: string,
): Promise<StoreActorContext> {
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!profile?.tenant_id) throw new NotFoundException('User tenant not found');
  return {
    tenantId: profile.tenant_id,
    scope: await resolveActorCapabilityOrganizationScope(
      prisma,
      profile.tenant_id,
      userId,
      STORE_CAPABILITY_ROLES,
    ),
  };
}

const STORE_ORGANIZATION_COLUMNS = [
  'organization_id',
  'i.organization_id',
  'r.organization_id',
] as const;

type StoreOrganizationColumn = (typeof STORE_ORGANIZATION_COLUMNS)[number];

function scopedOrganizationSql(
  scope: ActorOrganizationScope,
  column: StoreOrganizationColumn,
): Prisma.Sql {
  if (scope.tenantWide) return Prisma.empty;
  const identifier = Prisma.raw(
    assertSafeIdentifier(column, 'store organization column', {
      allowed: STORE_ORGANIZATION_COLUMNS,
    }),
  );
  // A scoped actor with no schools sees and mutates nothing; an empty IN ()
  // list must not reach Prisma.join (it throws, turning a denial into a 500).
  if (scope.organizationIds.length === 0) return Prisma.sql`AND FALSE`;
  const ids = Prisma.join(
    scope.organizationIds.map((id) => Prisma.sql`${id}::uuid`),
  );
  return Prisma.sql`AND ${identifier} IN (${ids})`;
}

/** Scoped roles see only rows attributed to one of their exact schools. */
export function storeReadScopeSql(
  scope: ActorOrganizationScope,
  column: StoreOrganizationColumn = 'organization_id',
): Prisma.Sql {
  return scopedOrganizationSql(scope, column);
}

/** A school-scoped role may never mutate a tenant-wide or another-school row. */
export function storeWriteScopeSql(
  scope: ActorOrganizationScope,
  column: StoreOrganizationColumn = 'organization_id',
): Prisma.Sql {
  return scopedOrganizationSql(scope, column);
}
