/**
 * Feature 93 PLC-6 (ledger BM-242): every plan catalogue, plan instance and
 * billing period operator route has one catalogue row citing its own pending
 * requirement id, and a release-restricted runtime refuses it.
 */
import {
  RequestMethod,
  ServiceUnavailableException,
  type Type,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import {
  gateOperation,
  validateCatalogue,
} from '../common/release-operation-catalogue.helper';
import { PlatformBillingPeriodsController } from '../platform-billing/platform-billing-periods.controller';
import { buildGateIndex } from '../release-catalogue/release-catalogue-gate.helper';
import {
  reachableIds,
  releaseLists,
} from '../release-catalogue/release-catalogue-excluded-family.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { PlanCatalogueStateController } from './plan-catalogue-state.controller';
import { PlanCatalogueController } from './plan-catalogue.controller';
import { PlanInstanceReadController } from './plan-instance-read.controller';
import { PlanInstanceController } from './plan-instance.controller';

/** `METHOD /api/v1/<path>` of every route handler of the controller. */
function bindingsOf(controller: Type): string[] {
  const base = String(Reflect.getMetadata('path', controller));
  return Object.getOwnPropertyNames(controller.prototype).flatMap((name) => {
    const handler: unknown = Object.getOwnPropertyDescriptor(
      controller.prototype,
      name,
    )?.value;
    if (typeof handler !== 'function') return [];
    const method: unknown = Reflect.getMetadata('method', handler);
    if (typeof method !== 'number') return [];
    const path = String(Reflect.getMetadata('path', handler));
    const suffix = path === '/' ? '' : `/${path}`;
    return [`${RequestMethod[method]} /api/v1/${base}${suffix}`];
  });
}

const compiled = [
  PlanCatalogueController,
  PlanCatalogueStateController,
  PlanInstanceController,
  PlanInstanceReadController,
  PlatformBillingPeriodsController,
].flatMap(bindingsOf);

const entries = RELEASE_CATALOGUE_ENTRIES.filter((entry) =>
  compiled.includes(entry.binding),
);

describe('plan catalogue release catalogue rows', () => {
  it('PLC-AC7: one row for every route, each citing its own pending id', () => {
    expect(compiled).toHaveLength(11);
    expect(entries.map((e) => e.binding).sort()).toEqual([...compiled].sort());
    expect(new Set(entries.map((e) => e.requirement_id)).size).toBe(11);
    for (const entry of entries) {
      expect(entry.requirement_id).toMatch(/^BP-(PLAN|BILLING)-[A-Z-]+-001$/);
      expect(entry.acceptance_ids).toEqual([
        entry.requirement_id.replace(/-001$/, '-AC-001'),
      ]);
    }
  });

  it('PLC-AC7: the rows pass the startup catalogue rules', () => {
    const verdict = validateCatalogue(
      entries,
      compiled.map((binding) => ({ binding, artifact_member: 'backend' })),
      ['backend'],
    );
    expect(verdict.findings).toEqual([]);
    expect(verdict.canonical_ids).toHaveLength(11);
  });

  it('PLC-AC8: a release-restricted runtime refuses every route', () => {
    for (const binding of compiled)
      expect(
        gateOperation({
          binding,
          catalogue: buildGateIndex(RELEASE_CATALOGUE_ENTRIES),
          admitted: new Set(),
        }),
      ).toEqual({
        allow: false,
        code: 'RELEASE.OPERATION.DISABLED',
        reason: 'NOT_ADMITTED',
      });
    const reachable = reachableIds(RELEASE_CATALOGUE_ENTRIES, releaseLists());
    expect(
      entries.filter((e) => reachable.has(e.catalogue_operation_id)),
    ).toEqual([]);
    const production = jest.replaceProperty(
      process.env,
      'NODE_ENV',
      'production',
    );
    try {
      const guard = new ReleaseAdmissionGuard(new Reflector());
      const context = new ExecutionContextHost(
        [],
        PlanCatalogueController,
        () => undefined,
      );
      expect(() => guard.canActivate(context)).toThrow(
        ServiceUnavailableException,
      );
    } finally {
      production.restore();
    }
  });
});
