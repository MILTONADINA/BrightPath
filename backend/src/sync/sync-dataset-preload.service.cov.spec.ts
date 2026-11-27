jest.mock('./sync-dataset-preload.helper', () => {
  const actual = jest.requireActual('./sync-dataset-preload.helper');
  return { ...actual, resolveSchoolRelationship: jest.fn() };
});
import { ForbiddenException } from '@nestjs/common';
import { PRELOAD_DATASET_ID } from '../offline/offline-preload-dataset.helper';
import { resolveSchoolRelationship } from './sync-dataset-preload.helper';
import { SyncDatasetPreloadService } from './sync-dataset-preload.service';

describe('preload scope', () => {
  it('forbids a principal with no school relationship and no cursor', async () => {
    (resolveSchoolRelationship as jest.Mock).mockResolvedValue(null);
    const leases = {
      observe: jest.fn().mockResolvedValue({ summary: {}, ended: null }),
    };
    const svc = new SyncDatasetPreloadService(
      {} as never,
      {} as never,
      leases as never,
    );
    await expect(
      svc.preload(
        {
          datasetId: PRELOAD_DATASET_ID,
          principalId: 'user-1',
          tenantId: 'tenant-1',
          schoolId: 'sch',
        },
        new Date('2026-01-01T00:00:00.000Z'),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
