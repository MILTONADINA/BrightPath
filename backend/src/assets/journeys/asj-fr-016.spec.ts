import 'reflect-metadata';
import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import { RequestMethod } from '@nestjs/common';
import {
  GUARDS_METADATA,
  PATH_METADATA,
  METHOD_METADATA,
} from '@nestjs/common/constants';
import { getMetadataStorage } from 'class-validator';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  ASSET_JOURNEY_ADMITTED_OPERATIONS,
  ASSET_JOURNEY_OPERATION_KEY,
  AssetJourneyAdmissionGuard,
  RELEASE_OPERATION_DISABLED,
} from './asj-admission.guard';
import { AssetJourneyAcquisitionController } from './asj-acquisition.controller';
import { AssetJourneyCustodyController } from './asj-custody.controller';
import { AssetJourneyMaintenanceController } from './asj-maintenance.controller';
import { AssetJourneyDisposalController } from './asj-disposal.controller';
import { AssetJourneyReportsController } from './asj-reports.controller';
import { AssetsAssignmentsController } from '../assets-assignments.controller';
import { AssetsController } from '../assets.controller';
import { AssetInventoryController } from '../asset-inventory.controller';
import { AssetsStoresController } from '../assets-stores.controller';
import { AssetCategoriesController } from '../asset-categories.controller';
import { MaintenanceRequestsController } from '../../maintenance/maintenance-requests.controller';
import { MaintenanceFacilitiesController } from '../../maintenance/maintenance-facilities.controller';
import { FinanceProcurementController } from '../../finance/finance-procurement.controller';
import { UpdateAssetDto, UpdateInventoryItemDto } from '../dto/assets.dto';
import {
  ASSET_PATCH_FORBIDDEN_FIELDS,
  AssetLegacyPatchGuard,
  INVENTORY_PATCH_FORBIDDEN_FIELDS,
  LEGACY_PATCH_FORBIDDEN_FIELDS_KEY,
  forbiddenFieldsIn,
  normalizeFieldName,
} from './asj-legacy-patch.guard';
import { AssetJourneyAdvisoriesCronController } from './asj-advisories.job';

const JOURNEY_CONTROLLERS = [
  AssetJourneyAcquisitionController,
  AssetJourneyCustodyController,
  AssetJourneyMaintenanceController,
  AssetJourneyDisposalController,
  AssetJourneyReportsController,
];

function handlers(controller: { prototype: object }) {
  const proto = controller.prototype as Record<string, unknown>;
  return Object.getOwnPropertyNames(proto)
    .filter(
      (name) => name !== 'constructor' && typeof proto[name] === 'function',
    )
    .filter(
      (name) =>
        Reflect.getMetadata(METHOD_METADATA, proto[name] as object) !==
        undefined,
    )
    .map((name) => ({
      name,
      fn: proto[name] as (...args: unknown[]) => unknown,
    }));
}

function contextFor(
  controller: new (...args: never[]) => unknown,
  fn: (...args: unknown[]) => unknown,
): ExecutionContext {
  return {
    getHandler: () => fn,
    getClass: () => controller,
  } as unknown as ExecutionContext;
}

describe('FR-016 asset and stock journeys are denied until a signed profile lists them', () => {
  const guard = new AssetJourneyAdmissionGuard(new Reflector());

  it('no operation is admitted: FIRST_SCHOOL_PORTAL_V1 enables no asset or stock row', () => {
    expect(ASSET_JOURNEY_ADMITTED_OPERATIONS.size).toBe(0);
  });

  it('every journey handler carries an operation id and is guarded by admission', () => {
    for (const controller of JOURNEY_CONTROLLERS) {
      const classGuards =
        Reflect.getMetadata(GUARDS_METADATA, controller) ?? [];
      expect(classGuards).toContain(AssetJourneyAdmissionGuard);
      for (const { name, fn } of handlers(controller)) {
        expect([
          controller.name,
          name,
          Reflect.getMetadata(ASSET_JOURNEY_OPERATION_KEY, fn),
        ]).toEqual([controller.name, name, expect.any(String)]);
      }
    }
  });

  it('every journey handler answers the registered disabled response', () => {
    expect(Array.from(JOURNEY_CONTROLLERS).length).toBeGreaterThan(0);
    for (const controller of JOURNEY_CONTROLLERS) {
      for (const { fn } of handlers(controller)) {
        try {
          guard.canActivate(contextFor(controller as never, fn));
          throw new Error('admitted');
        } catch (error) {
          expect((error as { getStatus(): number }).getStatus()).toBe(404);
          expect(
            (error as { getResponse(): { code: string } }).getResponse().code,
          ).toBe(RELEASE_OPERATION_DISABLED);
        }
      }
    }
  });

  it('a handler without an operation id fails closed', () => {
    const anonymous = () => undefined;
    expect(() =>
      guard.canActivate(contextFor(class X {} as never, anonymous)),
    ).toThrow();
  });

  it('route inventory: legacy custody and removal writers answer disabled', () => {
    const legacy: Array<[{ prototype: object }, string, string]> = [
      [AssetsAssignmentsController, 'assignAsset', 'legacy.asset.assign'],
      [AssetsAssignmentsController, 'unassignAsset', 'legacy.asset.unassign'],
      [AssetsAssignmentsController, 'transferAssets', 'legacy.asset.transfer'],
      [AssetsController, 'remove', 'legacy.asset.delete'],
      [AssetInventoryController, 'remove', 'legacy.inventory.delete'],
    ];
    for (const [controller, name, op] of legacy) {
      const fn = (controller.prototype as Record<string, object>)[name];
      expect(Reflect.getMetadata(ASSET_JOURNEY_OPERATION_KEY, fn)).toBe(op);
      expect(Reflect.getMetadata(GUARDS_METADATA, fn)).toContain(
        AssetJourneyAdmissionGuard,
      );
      expect(Reflect.getMetadata(PATH_METADATA, fn)).toBeDefined();
      expect(() =>
        guard.canActivate(contextFor(controller as never, fn as never)),
      ).toThrow();
    }
  });

  it('route inventory: legacy stores writers answer disabled (Feature 59 ledger absent)', () => {
    const stores: Array<[string, string]> = [
      ['createTransaction', 'legacy.stores.transaction'],
      ['processRequisition', 'legacy.stores.requisition.update'],
      ['updateItem', 'legacy.stores.item.quantity'],
    ];
    for (const [name, op] of stores) {
      const fn = (
        AssetsStoresController.prototype as unknown as Record<string, object>
      )[name];
      expect(Reflect.getMetadata(ASSET_JOURNEY_OPERATION_KEY, fn)).toBe(op);
      expect(Reflect.getMetadata(GUARDS_METADATA, fn)).toContain(
        AssetJourneyAdmissionGuard,
      );
      try {
        guard.canActivate(
          contextFor(AssetsStoresController as never, fn as never),
        );
        throw new Error('admitted');
      } catch (error) {
        expect(
          (error as { getResponse(): { code: string } }).getResponse().code,
        ).toBe(RELEASE_OPERATION_DISABLED);
      }
    }
  });

  it('the advisory job endpoint is admission-guarded and denied', () => {
    const fn = AssetJourneyAdvisoriesCronController.prototype.run;
    expect(
      Reflect.getMetadata(
        GUARDS_METADATA,
        AssetJourneyAdvisoriesCronController,
      ),
    ).toContain(AssetJourneyAdmissionGuard);
    expect(() =>
      guard.canActivate(
        contextFor(AssetJourneyAdvisoriesCronController as never, fn as never),
      ),
    ).toThrow();
  });
});

/**
 * Route inventory (spec "Legacy writers"): every POST/PUT/PATCH/DELETE handler
 * on the asset, stores, maintenance and procurement controllers must be
 * classified here. An unclassified handler fails, so a new custody- or
 * quantity-writing route cannot appear without either the journey allowlist,
 * the admission guard or the legacy PATCH field filter.
 */
type Kind =
  'JOURNEY' | 'DISABLED' | 'PATCH_FILTERED' | 'NOT_CUSTODY_OR_QUANTITY';
type Ctl = { name: string; prototype: object };

const INVENTORIED: Ctl[] = [
  ...JOURNEY_CONTROLLERS,
  AssetsController,
  AssetInventoryController,
  AssetsAssignmentsController,
  AssetsStoresController,
  AssetCategoriesController,
  MaintenanceRequestsController,
  MaintenanceFacilitiesController,
  FinanceProcurementController,
];

const NOT_CUSTODY: Record<string, string> = {
  // Open question (notes.md): POST /assets registers a new record with initial
  // values; the spec's legacy-writer list does not name it.
  'AssetsController.create':
    'registers a new asset record; no existing custody/quantity changes',
  // Open question (notes.md): opening quantity on a new inventory record.
  'AssetInventoryController.create':
    'creates an inventory record; no movement on an existing item',
  'AssetCategoriesController.createCategory': 'category metadata only',
  'AssetCategoriesController.updateCategory': 'category metadata only',
  'AssetCategoriesController.deleteCategory':
    'category metadata only (FK guard refuses in-use)',
  'MaintenanceRequestsController.create':
    'maintenance_requests rows only; no asset or stock write',
  'MaintenanceRequestsController.update':
    'maintenance_requests rows only; no asset or stock write',
  // Feature 59 FR-006: inspected completion writes maintenance_completions,
  // the request status and its audit fact only (maintenance-completion.helper.ts).
  'MaintenanceRequestsController.complete':
    'maintenance_completions + request status only; no asset or stock write',
  'MaintenanceFacilitiesController.create': 'facility register only',
  'MaintenanceFacilitiesController.update': 'facility register only',
  'FinanceProcurementController.createRequisition':
    'purchase_requisitions only; no receipt or stock write',
  'FinanceProcurementController.updateRequisition':
    'requisition status only; no order, receipt or stock write',
};

const PATCH_FILTERED: Record<string, readonly string[]> = {
  'AssetsController.update': ASSET_PATCH_FORBIDDEN_FIELDS,
  'AssetInventoryController.update': INVENTORY_PATCH_FORBIDDEN_FIELDS,
};

const MUTATING = new Set<RequestMethod>([
  RequestMethod.POST,
  RequestMethod.PUT,
  RequestMethod.PATCH,
  RequestMethod.DELETE,
]);

function mutatingHandlers(controller: Ctl) {
  return handlers(controller).filter(({ fn }) =>
    MUTATING.has(Reflect.getMetadata(METHOD_METADATA, fn) as RequestMethod),
  );
}

function admissionGuarded(controller: Ctl, fn: object): boolean {
  const guards = [
    ...((Reflect.getMetadata(GUARDS_METADATA, controller) as unknown[]) ?? []),
    ...((Reflect.getMetadata(GUARDS_METADATA, fn) as unknown[]) ?? []),
  ];
  const op =
    Reflect.getMetadata(ASSET_JOURNEY_OPERATION_KEY, fn) ??
    Reflect.getMetadata(ASSET_JOURNEY_OPERATION_KEY, controller);
  return guards.includes(AssetJourneyAdmissionGuard) && typeof op === 'string';
}

function classify(
  controller: Ctl,
  name: string,
  fn: object,
): Kind | 'UNCLASSIFIED' {
  const key = `${controller.name}.${name}`;
  if (
    (JOURNEY_CONTROLLERS as Ctl[]).includes(controller) &&
    admissionGuarded(controller, fn)
  )
    return 'JOURNEY';
  if (admissionGuarded(controller, fn)) return 'DISABLED';
  if (PATCH_FILTERED[key]) {
    const guards =
      (Reflect.getMetadata(GUARDS_METADATA, fn) as unknown[]) ?? [];
    const fields = Reflect.getMetadata(
      LEGACY_PATCH_FORBIDDEN_FIELDS_KEY,
      fn,
    ) as readonly string[] | undefined;
    return guards.includes(AssetLegacyPatchGuard) &&
      fields === PATCH_FILTERED[key]
      ? 'PATCH_FILTERED'
      : 'UNCLASSIFIED';
  }
  if (NOT_CUSTODY[key]) return 'NOT_CUSTODY_OR_QUANTITY';
  return 'UNCLASSIFIED';
}

describe('FR-016 route inventory over asset, stores, maintenance and procurement controllers', () => {
  it('every mutating handler is journey-allowlisted, disabled, field-filtered or proven non-custody', () => {
    const unclassified: string[] = [];
    for (const controller of INVENTORIED) {
      for (const { name, fn } of mutatingHandlers(controller)) {
        if (classify(controller, name, fn) === 'UNCLASSIFIED')
          unclassified.push(`${controller.name}.${name}`);
      }
    }
    expect(unclassified).toEqual([]);
  });

  it('the inventory actually sees handlers on each controller (no vacuous pass)', () => {
    // Journey report controllers are read-only; every other inventoried
    // controller has writers, so an empty enumeration means broken metadata.
    const writers = INVENTORIED.filter(
      (c) => c !== AssetJourneyReportsController,
    );
    expect(Array.from(writers).length).toBeGreaterThan(0);
    for (const controller of writers) {
      expect([
        controller.name,
        mutatingHandlers(controller).length > 0,
      ]).toEqual([controller.name, true]);
    }
  });

  it('every allowlist entry names a live handler (no stale exemption)', () => {
    const live = new Set(
      INVENTORIED.flatMap((c) =>
        mutatingHandlers(c).map(({ name }) => `${c.name}.${name}`),
      ),
    );
    for (const key of [
      ...Object.keys(NOT_CUSTODY),
      ...Object.keys(PATCH_FILTERED),
    ]) {
      expect([key, live.has(key)]).toEqual([key, true]);
    }
  });

  it('known custody and quantity writers are never on the non-custody allowlist', () => {
    const writers = [
      'AssetsAssignmentsController.assignAsset',
      'AssetsAssignmentsController.unassignAsset',
      'AssetsAssignmentsController.transferAssets',
      'AssetsController.remove',
      'AssetInventoryController.remove',
      'AssetsStoresController.createTransaction',
      'AssetsStoresController.processRequisition',
      'AssetsStoresController.updateItem',
    ];
    for (const key of writers) expect(NOT_CUSTODY[key]).toBeUndefined();
  });

  it('a field-filtered PATCH DTO exposes no custody/quantity field the filter misses', () => {
    const vocab = new Set(
      [
        ...ASSET_PATCH_FORBIDDEN_FIELDS,
        ...INVENTORY_PATCH_FORBIDDEN_FIELDS,
        'current_quantity',
        'to_user',
        'to_location',
      ].map(normalizeFieldName),
    );
    const pairs: Array<[new () => object, readonly string[]]> = [
      [UpdateAssetDto, ASSET_PATCH_FORBIDDEN_FIELDS],
      [UpdateInventoryItemDto, INVENTORY_PATCH_FORBIDDEN_FIELDS],
    ];
    expect(Array.from(pairs).length).toBeGreaterThan(0);
    for (const [dto, forbidden] of pairs) {
      const props = new Set(
        getMetadataStorage()
          .getTargetValidationMetadatas(dto, '', false, false)
          .map((m) => m.propertyName),
      );
      expect(props.size).toBeGreaterThan(0);
      const covered = new Set(forbidden.map(normalizeFieldName));
      const missed = [...props].filter(
        (p) =>
          vocab.has(normalizeFieldName(p)) &&
          !covered.has(normalizeFieldName(p)),
      );
      expect([dto.name, missed]).toEqual([dto.name, []]);
    }
  });
});

describe('FR-016 legacy PATCH rejects custody, location, status, quantity and value fields', () => {
  const patchGuard = new AssetLegacyPatchGuard(new Reflector());
  const ctx = (fn: object, body: unknown) =>
    ({
      getHandler: () => fn,
      getClass: () => AssetsController,
      switchToHttp: () => ({ getRequest: () => ({ body }) }),
    }) as unknown as ExecutionContext;
  const assetPatch = AssetsController.prototype.update as unknown as object;
  const inventoryPatch = AssetInventoryController.prototype
    .update as unknown as object;

  const rejects = (fn: object, body: unknown) => {
    try {
      patchGuard.canActivate(ctx(fn, body));
    } catch (error) {
      const e = error as {
        getStatus(): number;
        getResponse(): { code: string };
      };
      return [e.getStatus(), e.getResponse().code];
    }
    return null;
  };

  it('descriptive fields pass', () => {
    expect(
      patchGuard.canActivate(
        ctx(assetPatch, { asset_name: 'Projector', condition: 'good' }),
      ),
    ).toBe(true);
    expect(
      patchGuard.canActivate(
        ctx(inventoryPatch, { item_name: 'Chalk', reorder_level: 3 }),
      ),
    ).toBe(true);
    expect(patchGuard.canActivate(ctx(assetPatch, undefined))).toBe(true);
  });

  it.each([
    ['assigned_to', { assigned_to: '00000000-0000-4000-8000-000000000000' }],
    ['camelCase assignedTo', { assignedTo: 'x' }],
    ['location', { location: 'Room 9' }],
    ['location_id', { location_id: 'x' }],
    ['status', { status: 'disposed' }],
    ['purchase_price', { purchase_price: '1.00' }],
    ['current_value', { current_value: '0' }],
    ['null still counts as a write', { status: null }],
    ['school move', { organization_id: 'x' }],
  ])('PATCH /assets/:id rejects %s', (_label, body) => {
    expect(rejects(assetPatch, body)).toEqual([
      422,
      ErrorCode.ASSET_TRANSITION_INVALID,
    ]);
  });

  it.each([
    ['quantity', { quantity: 5 }],
    ['location', { location: 'Store 2' }],
    ['unit_price', { unit_price: '9.00' }],
    ['status', { status: 'inactive' }],
  ])('PATCH /assets/inventory/:id rejects %s', (_label, body) => {
    expect(rejects(inventoryPatch, body)).toEqual([
      422,
      ErrorCode.ASSET_TRANSITION_INVALID,
    ]);
  });

  it('an array body is refused rather than inspected', () => {
    expect(
      forbiddenFieldsIn([{ status: 'x' }], ASSET_PATCH_FORBIDDEN_FIELDS),
    ).toEqual(['<non-object body>']);
  });

  it('a handler wearing the guard without a field list fails closed', () => {
    expect(rejects(() => undefined, { asset_name: 'x' })).toEqual([
      422,
      ErrorCode.ASSET_TRANSITION_INVALID,
    ]);
  });
});
