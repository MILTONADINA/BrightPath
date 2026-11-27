import { DomainException, ErrorCode } from '../common/errors';
import { recordAssetModelSignal } from './asset-model-signals.helper';
import { PrismaService } from '../prisma/prisma.service';

/**
 * The in-service asset statuses the backend writes today (assign/unassign write
 * 'assigned'/'available'; the form and create default use 'in_use' and
 * 'in_storage'). 'under_repair', 'disposed' and 'missing' are out of service.
 * No status is invented here; the same list is in the database trigger
 * assets_return_to_service_requires_acceptance.
 */
export const ASSET_IN_SERVICE_STATUSES = [
  'available',
  'assigned',
  'in_use',
  'in_storage',
] as const;

const OPEN_WORK_ORDER_EXCLUDES = ['completed', 'cancelled'];

export function isInServiceStatus(status: string | null | undefined): boolean {
  return (
    typeof status === 'string' &&
    (ASSET_IN_SERVICE_STATUSES as readonly string[]).includes(status)
  );
}

export interface ReturnToServiceAsset {
  id: string;
  tenant_id: string;
  organization_id: string;
  status: string | null;
}

/**
 * FR-006, US-59.3 (BP-BLUEPRINT-0752-001): missing or stale acceptance prevents
 * return to service. Moving an asset from an out-of-service status to an
 * in-service one is refused (422 MAINTENANCE.RETURN_TO_SERVICE.ACCEPTANCE_MISSING)
 * while any open work order for the asset, in the same tenant and school leaf,
 * has no completion row for its current work-order version. Other transitions
 * pass. The database trigger enforces the same rule as the backstop for a race
 * between this read and the write, and for writers that bypass this guard.
 */
export async function assertReturnToServiceAllowed(
  prisma: Pick<
    PrismaService,
    'maintenance_requests' | 'maintenance_completions'
  >,
  asset: ReturnToServiceAsset,
  nextStatus: unknown,
): Promise<void> {
  if (typeof nextStatus !== 'string' || !isInServiceStatus(nextStatus)) return;
  if (isInServiceStatus(asset.status)) return;
  const scope = {
    tenant_id: asset.tenant_id,
    organization_id: asset.organization_id,
  };
  const open = await prisma.maintenance_requests.findMany({
    where: {
      ...scope,
      asset_id: asset.id,
      status: { notIn: OPEN_WORK_ORDER_EXCLUDES },
    },
    select: { id: true, work_order_version: true },
    orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
    take: 100,
  });
  for (const order of open) {
    const accepted = await prisma.maintenance_completions.findFirst({
      where: {
        ...scope,
        maintenance_request_id: order.id,
        work_order_version: order.work_order_version,
      },
      select: { id: true },
    });
    if (!accepted) {
      // FR-016 AC-011: redacted maintenance_acceptance_missing_total signal.
      recordAssetModelSignal(
        'maintenance_acceptance_missing_total',
        'asset.return_to_service',
        asset.id,
      );
      throw new DomainException(
        ErrorCode.MAINTENANCE_RETURN_TO_SERVICE_ACCEPTANCE_MISSING,
        'This asset has an open work order with no accepted inspection; it stays out of service.',
        { work_order_id: order.id },
      );
    }
  }
}
