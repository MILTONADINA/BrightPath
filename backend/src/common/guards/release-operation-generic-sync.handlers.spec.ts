import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import { handlerBindings } from '../../release-catalogue/release-catalogue-binding.helper';
import type { ReleaseCatalogueGateService } from '../../release-catalogue/release-catalogue-gate.service';
import type { ReleaseDisableStateService } from '../../release-control/release-disable-state.service';
import { SyncController } from '../../sync/sync.controller';
import { SyncOfflineController } from '../../sync/sync-offline.controller';
import { SyncRecordController } from '../../sync/sync-record.controller';
import { DomainException } from '../errors/domain.exception';
import {
  LEGACY_GENERIC_SYNC_HANDLERS,
  LEGACY_GENERIC_SYNC_OPERATION_IDS,
  legacyGenericSyncOperationId,
} from '../graph-typed-offline-policy-helper';
import { routeContext } from '../testing/app-module-routes.spec-helper';
import { ReleaseOperationGuard } from './release-operation.guard';

/**
 * INV-AUTHZ-028 / feature 39 FR-010: the legacy generic-sync denial is keyed
 * by exact controller + handler name. A handler renamed in the controller but
 * not in the table silently loses its GENERIC_SYNC classification, so each
 * catalogued legacy id must resolve from the REAL handler that serves its
 * binding.
 */
const CONTROLLERS = {
  SyncController,
  SyncRecordController,
  SyncOfflineController,
} as const;

const genericSync = RELEASE_CATALOGUE_ENTRIES.filter(
  (e) => e.operation_class === 'GENERIC_SYNC',
);

/** Real handlers (route-decorated methods) of the three legacy controllers. */
function servedBy(binding: string): { name: string; handler: string }[] {
  const out: { name: string; handler: string }[] = [];
  for (const [name, controller] of Object.entries(CONTROLLERS)) {
    for (const key of Object.getOwnPropertyNames(controller.prototype)) {
      if (key === 'constructor') continue;
      const handler: unknown = Reflect.get(controller.prototype, key);
      if (typeof handler !== 'function') continue;
      if (handlerBindings(controller, handler).includes(binding))
        out.push({ name, handler: key });
    }
  }
  return out;
}

describe('legacy generic sync handlers resolve from the real controllers', () => {
  it('fails closed on an empty census', () => {
    expect(genericSync.length).toBe(5);
    expect(
      Object.keys(LEGACY_GENERIC_SYNC_OPERATION_IDS).length,
    ).toBeGreaterThan(0);
  });

  it.each(genericSync.map((e) => [e.catalogue_operation_id, e.binding]))(
    '%s (%s) is classified from the handler that serves it',
    (id, binding) => {
      const served = servedBy(binding);
      expect(served).toHaveLength(1);
      expect(
        legacyGenericSyncOperationId(served[0].name, served[0].handler),
      ).toBe(id);
    },
  );

  it('every listed handler name exists on its controller', () => {
    const missing: string[] = [];
    for (const [name, handlers] of Object.entries(
      LEGACY_GENERIC_SYNC_HANDLERS,
    )) {
      const controller = CONTROLLERS[name as keyof typeof CONTROLLERS];
      for (const h of handlers)
        if (typeof controller?.prototype[h as never] !== 'function')
          missing.push(`${name}.${h}`);
    }
    expect(missing).toEqual([]);
  });

  it('POST /sync/:table is denied as GENERIC_SYNC, not as an unmapped binding', async () => {
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const env = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const guard = new ReleaseOperationGuard(
        new Reflector(),
        {
          isDisabled: () => Promise.resolve(false),
          isDisabledFresh: () => Promise.resolve(false),
        } as Pick<
          ReleaseDisableStateService,
          'isDisabled' | 'isDisabledFresh'
        > as ReleaseDisableStateService,
        {
          isCompiledTypedOperation: () => true,
        } as Pick<
          ReleaseCatalogueGateService,
          'isCompiledTypedOperation'
        > as ReleaseCatalogueGateService,
      );
      const handler = SyncController.prototype.refuseTableEnvelope;
      const ctx = routeContext({
        binding: 'POST /api/v1/sync/:table',
        controller: SyncController,
        handler,
      });
      const caught: unknown = await guard
        .canActivate(ctx)
        .catch((e: unknown) => e);
      expect(caught).toBeInstanceOf(DomainException);
      expect((caught as DomainException).getStatus()).toBe(404);
      expect(warn.mock.calls.map((c) => String(c[0])).join('\n')).toContain(
        'class=GENERIC_SYNC',
      );
    } finally {
      process.env.NODE_ENV = env;
      warn.mockRestore();
    }
  });
});
