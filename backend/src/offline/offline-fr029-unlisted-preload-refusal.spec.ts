/**
 * FR-029 (features/feature-57-api-sync.md): the server MUST refuse offline
 * operations that the signed release profile does not list. The legacy
 * GET /offline/preload bundle is not listed (the profile lists only the named
 * dataset served by GET /sync/datasets/:datasetId/preload), so it is refused
 * before any Prisma read with the one registered disabled-operation response
 * (O-53-4: 404 RELEASE.OPERATION.DISABLED, no details), identical to an
 * unknown operation (feature 28 US-28.2). The dataset policy route (no tenant
 * data) keeps working.
 */
import { HttpException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  SYNC_OFFLINE_RELEASE_PROFILE,
  type SyncOfflineProfile,
} from '../sync/sync-offline-profile';
import { OfflinePreloadController } from './offline-preload.controller';
import { OfflinePreloadDatasetController } from './offline-preload-dataset.controller';
import * as boundaries from './offline-boundaries.helper';
import { OfflinePreloadService } from './offline-preload.service';
import { OfflinePreloadDatasetService } from './offline-preload-dataset.service';
import { PRELOAD_DATASET_ID } from './offline-preload-dataset.helper';
import { STAFF_PRELOAD_JOURNEY_DESCRIPTOR } from './offline-journey-descriptor';
import {
  LEGACY_OFFLINE_PRELOAD_BUNDLE_ID,
  assertOfflinePreloadBundleListed,
  isOfflinePreloadBundleListed,
} from './offline-preload-profile-gate.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const USER = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

/** Prisma stand-in that records every model.method access and call. */
function recordingPrisma(): { prisma: never; calls: string[] } {
  const calls: string[] = [];
  const prisma = new Proxy(
    {},
    {
      get: (_t, model) =>
        new Proxy(
          {},
          {
            get:
              (_m, method) =>
              (...args: unknown[]) => {
                calls.push(`${String(model)}.${String(method)}`);
                void args;
                return Promise.resolve(null);
              },
          },
        ),
    },
  );
  return { prisma: prisma as never, calls };
}

async function refusal(p: Promise<unknown>): Promise<DomainException> {
  try {
    await p;
  } catch (e) {
    return e as DomainException;
  }
  throw new Error('expected the legacy preload to be refused');
}

describe('FR-029 unlisted offline preload bundle is refused before any read', () => {
  const req = { user: { sub: USER, tenant_id: TENANT } } as never;

  it('the release profile lists only the named paginated dataset, not the legacy bundle', () => {
    expect(SYNC_OFFLINE_RELEASE_PROFILE.datasets).toEqual([PRELOAD_DATASET_ID]);
    expect(SYNC_OFFLINE_RELEASE_PROFILE.datasets).not.toContain(
      LEGACY_OFFLINE_PRELOAD_BUNDLE_ID,
    );
    expect(isOfflinePreloadBundleListed()).toBe(false);
  });

  it('GET /offline/preload refuses with RELEASE.OPERATION.DISABLED (404) and zero Prisma calls', async () => {
    // The route's feature 27 FR-010 journey gate and feature 39 FR-001
    // envelope gate run first (each refuses on its own, proven in their
    // specs); with both admitted, the unlisted bundle is still refused here
    // before any read.
    const { prisma, calls } = recordingPrisma();
    const service = new OfflinePreloadService(prisma);
    const envelopes = {
      requireAdmitted: jest
        .fn()
        .mockReturnValue({ journey_id: 'offline.preload' }),
    };
    const controller = new OfflinePreloadController(
      service,
      envelopes as never,
    );
    const journeyAdmitted = jest
      .spyOn(boundaries, 'assertPreloadAdmitted')
      .mockImplementation(() => undefined);
    const err = await refusal((async () => controller.preload(req))()).finally(
      () => journeyAdmitted.mockRestore(),
    );

    expect(err).toBeInstanceOf(DomainException);
    expect(err.code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
    expect((err as HttpException).getStatus()).toBe(404);
    expect(calls).toEqual([]);
  });

  it('the service itself refuses before any read even with an admitted journey descriptor', async () => {
    const { prisma, calls } = recordingPrisma();
    const service = new OfflinePreloadService(prisma);

    const err = await refusal(
      service.preload(USER, STAFF_PRELOAD_JOURNEY_DESCRIPTOR),
    );

    expect(err).toBeInstanceOf(DomainException);
    expect(err.code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
    expect(calls).toEqual([]);
  });

  it('the refusal carries no tenant, school or principal identifier', async () => {
    const { prisma } = recordingPrisma();
    const service = new OfflinePreloadService(prisma);
    const err = await refusal(service.preload(USER));
    const body = JSON.stringify(err.getResponse());
    expect(body).not.toContain(TENANT);
    expect(body).not.toContain(USER);
    expect(body).not.toContain(LEGACY_OFFLINE_PRELOAD_BUNDLE_ID);
  });

  it('the gate is profile-driven: it opens only for a profile that lists the bundle', () => {
    const listing: SyncOfflineProfile = {
      ...SYNC_OFFLINE_RELEASE_PROFILE,
      datasets: [PRELOAD_DATASET_ID, LEGACY_OFFLINE_PRELOAD_BUNDLE_ID],
    };
    expect(() => assertOfflinePreloadBundleListed(listing)).not.toThrow();
    expect(() => assertOfflinePreloadBundleListed()).toThrow(DomainException);
  });

  it('GET /offline/preload/datasets/:datasetId still describes the policy without tenant data', () => {
    // The policy route is served by its own controller (offline.module.ts).
    const { calls } = recordingPrisma();
    const controller = new OfflinePreloadDatasetController(
      new OfflinePreloadDatasetService(),
    );
    const policy = controller.describeDataset({
      datasetId: PRELOAD_DATASET_ID,
    });
    expect(policy).toEqual(
      expect.objectContaining({ dataset_id: PRELOAD_DATASET_ID }),
    );
    expect(calls).toEqual([]);
  });
});
