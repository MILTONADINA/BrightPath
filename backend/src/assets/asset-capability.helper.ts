import { ForbiddenException } from '@nestjs/common';
import {
  type AssetStockCapability,
  ASSET_STOCK_CAPABILITIES,
} from '../common/capabilities/asset-stock.capabilities';
import {
  type ActorOrganizationScope,
  resolveActorCapabilityOrganizationScope,
} from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Transitional grant source (OWNER-GRANT-001 has no grant store yet): a
 * capability is held through the school-scoped role rows listed here, never
 * through a role label alone. A capability with no entry is refused, so a new
 * id is denied until a grant source is declared for it.
 */
const CAPABILITY_GRANT_ROLES: Partial<
  Record<AssetStockCapability, readonly string[]>
> = {
  'asset.stock.movement.append': ['admin', 'store_keeper'],
  'asset.stock.reservation.manage': ['admin', 'store_keeper'],
  'asset.stock.balance.read': ['admin', 'store_keeper', 'teacher'],
  'asset.stock.count.record': ['admin', 'store_keeper'],
  'asset.stock.correction.approve': ['admin'],
  'asset.stock.item.classify': ['admin'],
  'asset.category.policy.publish': ['admin'],
  'asset.class.approval.declare': ['admin'],
};

export interface AssetCapabilityContext {
  tenantId: string;
  scope: ActorOrganizationScope;
}

/**
 * Resolves the caller's tenant and the school leaves in which they hold the
 * capability. Refuses (403) when the capability is unknown or no school-scoped
 * role row grants it. Prisma is service_role, so this scope is the only
 * isolation between schools of one tenant.
 */
export async function resolveAssetCapability(
  prisma: PrismaService,
  userId: string,
  capability: AssetStockCapability,
): Promise<AssetCapabilityContext> {
  const roles = CAPABILITY_GRANT_ROLES[capability];
  if (!roles || !ASSET_STOCK_CAPABILITIES.includes(capability)) {
    throw new ForbiddenException({
      code: 'AUTH.ROLE.INSUFFICIENT',
      message: 'No grant source exists for this operation.',
    });
  }
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!profile?.tenant_id) {
    throw new ForbiddenException('The caller has no tenant');
  }
  return {
    tenantId: profile.tenant_id,
    scope: await resolveActorCapabilityOrganizationScope(
      prisma,
      profile.tenant_id,
      userId,
      roles,
    ),
  };
}
