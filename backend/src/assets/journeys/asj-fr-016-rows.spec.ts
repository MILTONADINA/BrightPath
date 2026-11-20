import 'reflect-metadata';
import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import { GUARDS_METADATA, METHOD_METADATA } from '@nestjs/common/constants';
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
import { AssetJourneyAdvisoriesCronController } from './asj-advisories.job';
import { AssetsAssignmentsController } from '../assets-assignments.controller';
import { AssetsController } from '../assets.controller';
import { AssetInventoryController } from '../asset-inventory.controller';
import { AssetsStoresController } from '../assets-stores.controller';

type Ctl = { name: string; prototype: object };

const CONTROLLERS: Ctl[] = [
  AssetJourneyAcquisitionController,
  AssetJourneyCustodyController,
  AssetJourneyMaintenanceController,
  AssetJourneyDisposalController,
  AssetJourneyReportsController,
  AssetJourneyAdvisoriesCronController,
  AssetsAssignmentsController,
  AssetsController,
  AssetInventoryController,
  AssetsStoresController,
];

/** Every real route handler (controller + function) carrying an operation id. */
function handlersFor(operation: string) {
  const found: Array<{ controller: Ctl; fn: object }> = [];
  for (const controller of CONTROLLERS) {
    const proto = controller.prototype as Record<string, unknown>;
    for (const name of Object.getOwnPropertyNames(proto)) {
      const fn = proto[name];
      if (name === 'constructor' || typeof fn !== 'function') continue;
      if (Reflect.getMetadata(METHOD_METADATA, fn) === undefined) continue;
      const op =
        Reflect.getMetadata(ASSET_JOURNEY_OPERATION_KEY, fn) ??
        Reflect.getMetadata(ASSET_JOURNEY_OPERATION_KEY, controller);
      if (op === operation) found.push({ controller, fn });
    }
  }
  return found;
}

function denied(controller: Ctl, fn: object) {
  const guard = new AssetJourneyAdmissionGuard(new Reflector());
  const ctx = { getHandler: () => fn, getClass: () => controller } as unknown as ExecutionContext;
  try {
    guard.canActivate(ctx);
  } catch (error) {
    const e = error as { getStatus(): number; getResponse(): { code: string; retryable: boolean } };
    return [e.getStatus(), e.getResponse().code, e.getResponse().retryable];
  }
  return 'ADMITTED';
}

/** Each operation maps to a live, admission-guarded handler that answers the disabled response. */
function expectOperationsDenied(operations: string[]) {
  expect(ASSET_JOURNEY_ADMITTED_OPERATIONS.size).toBe(0);
  for (const operation of operations) {
    const handlers = handlersFor(operation);
    expect([operation, handlers.length]).toEqual([operation, expect.any(Number)]);
    expect(handlers.length).toBeGreaterThan(0);
    for (const { controller, fn } of handlers) {
      const guards = [
        ...((Reflect.getMetadata(GUARDS_METADATA, controller) as unknown[]) ?? []),
        ...((Reflect.getMetadata(GUARDS_METADATA, fn) as unknown[]) ?? []),
      ];
      expect([operation, guards.includes(AssetJourneyAdmissionGuard)]).toEqual([operation, true]);
      expect([operation, denied(controller, fn)]).toEqual([
        operation,
        [404, RELEASE_OPERATION_DISABLED, false],
      ]);
    }
  }
}

describe('FR-016 FIRST_SCHOOL_PORTAL_V1 enables no asset or stock row: server denial per requirement', () => {
  it('BP-BLUEPRINT-0757-001 FR-016: acquisition commitment and receipt are denied until a signed profile lists them', () => {
    expectOperationsDenied(['procurement.commitment.record', 'asset.receipt.record']);
  });

  it('BP-BLUEPRINT-0758-001 FR-016: reservation, handover, acknowledgement, assignment and legacy custody writers are denied', () => {
    expectOperationsDenied([
      'asset.reservation.create',
      'asset.handover.create',
      'asset.handover.acknowledge',
      'asset.assignment.transition',
      'legacy.asset.assign',
      'legacy.asset.unassign',
      'legacy.asset.transfer',
    ]);
  });

  it('BP-BLUEPRINT-0759-001 FR-016: fault report, work order and acceptance are denied', () => {
    expectOperationsDenied([
      'maintenance.fault.report',
      'maintenance.workorder.issue',
      'maintenance.acceptance.record',
    ]);
  });

  it('BP-BLUEPRINT-0760-001 FR-016: disposal chain and legacy asset removal are denied', () => {
    expectOperationsDenied([
      'asset.disposal.request',
      'asset.disposal.approve',
      'asset.disposal.complete',
      'asset.disposal.reverse',
      'asset.disposal.correct',
      'legacy.asset.delete',
    ]);
  });

  it('BP-BLUEPRINT-0761-001 FR-016: replenishment advisory list and evaluation are denied', () => {
    expectOperationsDenied(['asset.advisory.list', 'asset.advisory.evaluate']);
  });

  it('BP-BLUEPRINT-0762-001 FR-016: every asset and stock report is denied', () => {
    expectOperationsDenied([
      'asset.report.register',
      'asset.report.valuation',
      'asset.report.maintenance',
      'asset.report.missing',
      'asset.report.custody',
      'asset.report.stock',
    ]);
  });

  it('BP-BLUEPRINT-0763-001 FR-016: asset class activation is denied', () => {
    expectOperationsDenied(['asset.class.activate']);
  });

  it('BP-BLUEPRINT-0764-001 FR-016: legacy stock and inventory writers are denied', () => {
    expectOperationsDenied([
      'legacy.stores.transaction',
      'legacy.stores.requisition.update',
      'legacy.stores.item.quantity',
      'legacy.inventory.delete',
    ]);
  });

  it('BP-BLUEPRINT-0765-001 FR-016: offline scan intent replay is denied', () => {
    expectOperationsDenied(['asset.scan.intents']);
  });
});
