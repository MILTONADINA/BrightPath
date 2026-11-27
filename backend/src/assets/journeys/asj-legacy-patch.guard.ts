import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  SetMetadata,
  UseGuards,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiResponse } from '@nestjs/swagger';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  AssetJourneyAdmissionGuard,
  ASSET_JOURNEY_OPERATION_KEY,
} from './asj-admission.guard';

/**
 * FR-016 "Legacy writers": PATCH /assets/:id and PATCH /assets/inventory/:id
 * stay available for descriptive fields only. Custody, location, status and
 * value (and, for stock, on-hand quantity) change only through the journey
 * transitions, the disposal chain or a forward correction, so a legacy PATCH
 * that names any of them is refused before the handler runs, with no partial
 * effect.
 */
export const LEGACY_PATCH_FORBIDDEN_FIELDS_KEY =
  'asset_legacy_patch_forbidden_fields';

/**
 * PATCH /assets/:id. `organization_id` moves an asset to another school leaf,
 * which is a custody/location change (deny by default; see open questions).
 */
export const ASSET_PATCH_FORBIDDEN_FIELDS = Object.freeze([
  'assigned_to',
  'location',
  'location_id',
  'organization_id',
  'status',
  'purchase_price',
  'purchase_currency',
  'current_value',
  'value',
  'custody_version',
] as const);

/** PATCH /assets/inventory/:id: on-hand quantity is a stock movement. */
export const INVENTORY_PATCH_FORBIDDEN_FIELDS = Object.freeze([
  'quantity',
  'current_stock',
  'location',
  'location_id',
  'organization_id',
  'status',
  'is_active',
  'unit_price',
  'unit_cost',
  'value',
] as const);

/** Compares `assignedTo`, `assigned_to` and `ASSIGNED-TO` alike. */
export function normalizeFieldName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/** Returns the forbidden fields the body names (presence, even null, counts). */
export function forbiddenFieldsIn(
  body: unknown,
  forbidden: readonly string[],
): string[] {
  if (body === null || body === undefined) return [];
  if (typeof body !== 'object' || Array.isArray(body))
    return ['<non-object body>'];
  const blocked = new Set(forbidden.map(normalizeFieldName));
  return Object.keys(body as Record<string, unknown>).filter((key) =>
    blocked.has(normalizeFieldName(key)),
  );
}

@Injectable()
export class AssetLegacyPatchGuard implements CanActivate {
  private readonly logger = new Logger('AssetLegacyPatch');

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const forbidden = this.reflector.get<readonly string[] | undefined>(
      LEGACY_PATCH_FORBIDDEN_FIELDS_KEY,
      context.getHandler(),
    );
    // A handler wearing the guard without a field list fails closed.
    if (!forbidden || forbidden.length === 0) {
      throw new DomainException(
        ErrorCode.ASSET_TRANSITION_INVALID,
        'This update path is not configured.',
      );
    }
    const body = context.switchToHttp().getRequest<{ body?: unknown }>().body;
    const named = forbiddenFieldsIn(body, forbidden);
    if (named.length === 0) return true;
    // Field names only: no identifiers or values are logged.
    this.logger.warn(`legacy patch refused fields=${named.length}`);
    throw new DomainException(
      ErrorCode.ASSET_TRANSITION_INVALID,
      'Custody, location, status, quantity and value change only through the asset journeys.',
      { fields: named },
    );
  }
}

/** Applies the legacy PATCH field filter to a handler. */
export function LegacyPatchForbids(fields: readonly string[]) {
  return applyDecorators(
    SetMetadata(LEGACY_PATCH_FORBIDDEN_FIELDS_KEY, fields),
    UseGuards(AssetLegacyPatchGuard),
    ApiResponse({
      status: 422,
      description:
        'ASSET.TRANSITION.INVALID: custody, location, status, quantity or value fields are not writable here',
    }),
  );
}

/**
 * Legacy stores writers that must delegate to the Feature 59 movement ledger.
 * That ledger is not in this tree, so they answer the disabled response.
 * The ids are not yet in ASSET_JOURNEY_OPERATIONS (asj-admission.guard.ts is
 * owned by another group); the integrator adds them there (wiring.md). The
 * admission guard reads the raw metadata string, so denial holds either way.
 */
export const ASSET_LEGACY_STORES_OPERATIONS = [
  'legacy.stores.transaction',
  'legacy.stores.requisition.update',
  'legacy.stores.item.quantity',
] as const;

export type AssetLegacyStoresOperation =
  (typeof ASSET_LEGACY_STORES_OPERATIONS)[number];

/** Disabled legacy stores writer: admission guard plus operation id. */
export function LegacyStoresWriter(operation: AssetLegacyStoresOperation) {
  return applyDecorators(
    UseGuards(AssetJourneyAdmissionGuard),
    SetMetadata(ASSET_JOURNEY_OPERATION_KEY, operation),
    ApiResponse({
      status: 404,
      description:
        'RELEASE.OPERATION.DISABLED: not admitted by the active release profile',
    }),
  );
}
