import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import { ReleaseOperationGuard } from '../common/guards/release-operation.guard';
import { ReleaseDisableStateService } from '../release-control/release-disable-state.service';
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';
import { PlatformAdminController } from '../platform/platform-admin.controller';
import { ReleaseCatalogueAdmissionService } from '../release-catalogue/release-catalogue-admission.service';
import { handlerBindings } from '../release-catalogue/release-catalogue-binding.helper';
import { ReleaseCatalogueGateService } from '../release-catalogue/release-catalogue-gate.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from '../release-catalogue/release-catalogue.tokens';

/** AC4. J083 rides one route that already existed; it is put to the real
 * release guard in a restricted runtime. */
const controller = PlatformAdminController;
const handler = PlatformAdminController.prototype.getAuditLogs;

async function decide(entries: readonly CatalogueEntry[]): Promise<boolean> {
  const module = await Test.createTestingModule({
    providers: [
      Reflector,
      ReleaseOperationGuard,
      ReleaseCatalogueGateService,
      { provide: RELEASE_CATALOGUE_ENTRIES_TOKEN, useValue: entries },
      {
        // Nothing is admitted; a restricted runtime never reads admission.
        provide: ReleaseCatalogueAdmissionService,
        useValue: {
          admittedOperationIds: () => Promise.resolve(new Set<string>()),
        },
      },
      {
        provide: ReleaseDisableStateService,
        useValue: {
          isDisabled: () => Promise.resolve(false),
          isDisabledFresh: () => Promise.resolve(false),
        },
      },
    ],
  }).compile();
  const context = new ExecutionContextHost(
    [{ method: 'GET' }, {}],
    controller,
    handler,
  );
  context.setType('http');
  try {
    return await module.get(ReleaseOperationGuard).canActivate(context);
  } finally {
    await module.close();
  }
}

describe('wave l J083 route', () => {
  const nodeEnv = process.env.NODE_ENV;
  beforeEach(() => {
    process.env.NODE_ENV = 'production';
  });
  afterEach(() => {
    process.env.NODE_ENV = nodeEnv;
  });
  const binding = handlerBindings(controller, handler)[0];

  it('refuses the existing J083 route', async () => {
    expect(binding).toBe('GET /api/v1/platform/audit-logs');
    await expect(decide(RELEASE_CATALOGUE_ENTRIES)).rejects.toThrow(
      'This operation is not available.',
    );
  });

  it('would let that route through if an entry for it were planted', async () => {
    const template = RELEASE_CATALOGUE_ENTRIES.find(
      (entry) =>
        entry.deny_only !== true && entry.operation_class !== 'GENERIC_SYNC',
    );
    if (!template) throw new Error('the compiled catalogue has no typed entry');
    const planted = {
      ...template,
      binding,
      catalogue_operation_id: 'planted.wave-l.audit-logs',
    };
    await expect(decide([...RELEASE_CATALOGUE_ENTRIES, planted])).resolves.toBe(
      true,
    );
  });
});
