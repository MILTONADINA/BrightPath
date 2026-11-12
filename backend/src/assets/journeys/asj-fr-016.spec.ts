import 'reflect-metadata';
import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import { GUARDS_METADATA, PATH_METADATA, METHOD_METADATA } from '@nestjs/common/constants';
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
    .filter((name) => name !== 'constructor' && typeof proto[name] === 'function')
    .filter((name) => Reflect.getMetadata(METHOD_METADATA, proto[name] as object) !== undefined)
    .map((name) => ({ name, fn: proto[name] as (...args: unknown[]) => unknown }));
}

function contextFor(controller: new (...args: never[]) => unknown, fn: (...args: unknown[]) => unknown): ExecutionContext {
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
      const classGuards = Reflect.getMetadata(GUARDS_METADATA, controller) ?? [];
      expect(classGuards).toContain(AssetJourneyAdmissionGuard);
      for (const { name, fn } of handlers(controller)) {
        expect([controller.name, name, Reflect.getMetadata(ASSET_JOURNEY_OPERATION_KEY, fn)]).toEqual([
          controller.name, name, expect.any(String),
        ]);
      }
    }
  });

  it('every journey handler answers the registered disabled response', () => {
    for (const controller of JOURNEY_CONTROLLERS) {
      for (const { fn } of handlers(controller)) {
        try {
          guard.canActivate(contextFor(controller as never, fn));
          throw new Error('admitted');
        } catch (error) {
          expect((error as { getStatus(): number }).getStatus()).toBe(404);
          expect((error as { getResponse(): { code: string } }).getResponse().code).toBe(RELEASE_OPERATION_DISABLED);
        }
      }
    }
  });

  it('a handler without an operation id fails closed', () => {
    const anonymous = () => undefined;
    expect(() => guard.canActivate(contextFor(class X {} as never, anonymous))).toThrow();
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
      expect(Reflect.getMetadata(GUARDS_METADATA, fn)).toContain(AssetJourneyAdmissionGuard);
      expect(Reflect.getMetadata(PATH_METADATA, fn)).toBeDefined();
      expect(() => guard.canActivate(contextFor(controller as never, fn as never))).toThrow();
    }
  });
});
