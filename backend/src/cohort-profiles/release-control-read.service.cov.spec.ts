jest.mock('../common/pending-schema.helper', () => ({
  requireAppliedSchema: jest.fn(
    (_feature: string, _migration: string, work: () => unknown) => work(),
  ),
}));
jest.mock('./release-control-read.helper', () => ({
  listManifests: jest.fn(async () => ({ items: [{ id: 'man-1' }] })),
  listCohortMembers: jest.fn(async () => ({ items: [{ id: 'mem-1' }] })),
}));
jest.mock('./release-control-history.helper', () => ({
  manifestTransitions: jest.fn(
    async () => new Map([['man-1', [{ id: 'tr-1' }]]]),
  ),
  recentVerificationFailures: jest.fn(async () => [{ id: 'fail-1' }]),
}));
jest.mock('./release-environment', () => ({
  releaseEnvironment: () => 'sandbox',
}));

import {
  listCohortMembers,
  listManifests,
} from './release-control-read.helper';
import { ReleaseControlReadService } from './release-control-read.service';

describe('ReleaseControlReadService', () => {
  const service = new ReleaseControlReadService({} as never);

  it('attaches transitions and verification failures to the manifest page', async () => {
    const page = await service.manifests({ limit: 10 } as never);
    expect(listManifests).toHaveBeenCalledWith({}, 'sandbox', { limit: 10 });
    expect(page.items[0]).toMatchObject({
      id: 'man-1',
      transitions: [{ id: 'tr-1' }],
    });
    expect(page.verification_failures).toEqual([{ id: 'fail-1' }]);
  });

  it('lists cohort members through the applied-schema gate', async () => {
    await expect(service.cohorts({ limit: 5 } as never)).resolves.toEqual({
      items: [{ id: 'mem-1' }],
    });
    expect(listCohortMembers).toHaveBeenCalledWith({}, { limit: 5 });
  });
});
