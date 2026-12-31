import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { createHash } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { admitAssetJourney } from './asj-door.helper';
import { ASSET_JOURNEY_DOORS } from './asj-doors';

/**
 * FR-016 (PROVISIONAL, default 21 of the 2026-12-31 cloud defaults): a journey
 * operation is admitted to the holder of its stored grant (asj-doors.ts); the
 * release catalogue keeps it off every release list. Legacy custody/quantity
 * writers (O-48-6: disable until the governed delegate is admitted), the
 * advisory job and the alerts read have no door and are denied by this guard.
 */
export const ASSET_JOURNEY_OPERATION_KEY = 'asset_journey_operation';

/** Operations admitted to everybody by a signed profile. Empty: none signed. */
export const ASSET_JOURNEY_ADMITTED_OPERATIONS: ReadonlySet<string> =
  Object.freeze(new Set<string>());

export const ASSET_JOURNEY_OPERATIONS = [
  'procurement.commitment.record',
  'asset.receipt.record',
  'asset.reservation.create',
  'asset.handover.create',
  'asset.handover.acknowledge',
  'asset.assignment.transition',
  'maintenance.fault.report',
  'maintenance.workorder.issue',
  'maintenance.acceptance.record',
  'asset.disposal.request',
  'asset.disposal.review',
  'asset.disposal.approve',
  'asset.disposal.complete',
  'asset.disposal.reverse',
  'asset.disposal.correct',
  'asset.report.register',
  'asset.report.valuation',
  'asset.report.maintenance',
  'asset.report.missing',
  'asset.report.custody',
  'asset.report.stock',
  'asset.class.activate',
  'asset.scan.intents',
  'asset.advisory.list',
  'asset.advisory.evaluate',
  'asset.alert.list',
  // Legacy writers replaced by the journeys above.
  'legacy.asset.assign',
  'legacy.asset.unassign',
  'legacy.asset.transfer',
  'legacy.asset.delete',
  'legacy.inventory.delete',
  'legacy.stores.transaction',
  'legacy.stores.requisition.update',
  'legacy.stores.item.quantity',
] as const;

export type AssetJourneyOperation = (typeof ASSET_JOURNEY_OPERATIONS)[number];

export const AssetJourneyOperation = (operation: AssetJourneyOperation) =>
  SetMetadata(ASSET_JOURNEY_OPERATION_KEY, operation);

export const RELEASE_OPERATION_DISABLED = 'RELEASE.OPERATION.DISABLED';

export function isAssetJourneyOperationAdmitted(
  operation: string,
  admitted: ReadonlySet<string> = ASSET_JOURNEY_ADMITTED_OPERATIONS,
): boolean {
  return admitted.has(operation);
}

@Injectable()
export class AssetJourneyAdmissionGuard implements CanActivate {
  private readonly logger = new Logger('AssetJourneyAdmission');

  constructor(
    private readonly reflector: Reflector,
    @Optional() private readonly prisma?: PrismaService,
  ) {}

  canActivate(context: ExecutionContext): boolean | Promise<boolean> {
    const operation = this.reflector.getAllAndOverride<string | undefined>(
      ASSET_JOURNEY_OPERATION_KEY,
      [context.getHandler(), context.getClass()],
    );
    // A handler on a journey controller without an operation id fails closed.
    if (operation && isAssetJourneyOperationAdmitted(operation)) return true;
    const door = operation ? ASSET_JOURNEY_DOORS[operation] : undefined;
    // Without the grant store there is nothing to read: refused.
    if (door && this.prisma) {
      return admitAssetJourney(
        this.prisma,
        door,
        context.switchToHttp().getRequest(),
      );
    }
    const ref = createHash('sha256')
      .update(operation ?? 'unregistered')
      .digest('hex')
      .slice(0, 12);
    this.logger.warn(`asset journey denied op_ref=${ref}`);
    // Byte-identical disabled response decided by O-53-4 / DC-5.
    throw new NotFoundException({
      statusCode: 404,
      code: RELEASE_OPERATION_DISABLED,
      retryable: false,
      message: 'This operation is not enabled in the active release.',
    });
  }
}
