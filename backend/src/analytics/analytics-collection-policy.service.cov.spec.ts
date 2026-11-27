import { ConflictException } from '@nestjs/common';
import { AnalyticsCollectionPolicyService } from './analytics-collection-policy.service';

const scope = { tenantId: 't1', organizationId: 'org-1' };
const input = {
  collectionCode: 'C1',
  policyRef: 'pol',
  intentId: 'idem-test-1',
};

function svc() {
  const store = {
    findLatest: jest.fn(),
    findByIntent: jest.fn().mockResolvedValue(null),
    commitVersion: jest.fn().mockResolvedValue({ participation_contests: 1 }),
  };
  return {
    store,
    service: new AnalyticsCollectionPolicyService(store as never),
  };
}

describe('AnalyticsCollectionPolicyService', () => {
  it('reports availability from the latest version', async () => {
    const { store, service } = svc();
    store.findLatest.mockResolvedValueOnce(null);
    await expect(service.availability(scope, 'C1')).resolves.toBe(
      'NOT_CONFIGURED',
    );
    store.findLatest.mockResolvedValueOnce({ state: 'ACTIVE' });
    await expect(service.availability(scope)).resolves.toBe('ACTIVE');
    store.findLatest.mockResolvedValueOnce({ state: 'WITHDRAWN' });
    await expect(service.availability(scope, 'C1')).resolves.toBe('WITHDRAWN');
  });

  it('replays a matching intent and refuses a reused one', async () => {
    const { store, service } = svc();
    store.findByIntent.mockResolvedValue({
      collectionCode: 'C1',
      policyRef: 'pol',
      versionNo: 2,
      state: 'ACTIVE',
    });
    await expect(service.configure(scope, 'u1', input)).resolves.toMatchObject({
      replayed: true,
      versionNo: 2,
    });
    await expect(
      service.configure(scope, 'u1', { ...input, policyRef: 'other' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('refuses configure when active and withdraw when not', async () => {
    const { store, service } = svc();
    store.findLatest.mockResolvedValue({ state: 'ACTIVE', versionNo: 1 });
    await expect(service.configure(scope, 'u1', input)).rejects.toBeInstanceOf(
      ConflictException,
    );
    await expect(service.withdraw(scope, 'u1', input)).resolves.toMatchObject({
      state: 'WITHDRAWN',
      replayed: false,
    });
    expect(store.commitVersion).toHaveBeenCalledWith(
      scope,
      expect.objectContaining({
        versionNo: 2,
        state: 'WITHDRAWN',
        actorId: 'u1',
      }),
      expect.any(Array),
    );
    store.findLatest.mockResolvedValue({ state: 'WITHDRAWN', versionNo: 2 });
    await expect(
      service.withdraw(scope, 'u1', { ...input, intentId: 'idem-test-2' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('turns an intent race into a replay or a conflict, and rethrows other errors', async () => {
    const { store, service } = svc();
    store.findLatest.mockResolvedValue(null);
    store.commitVersion.mockRejectedValueOnce(
      new Error('INTENT_ALREADY_RECORDED'),
    );
    store.findByIntent.mockResolvedValueOnce(null).mockResolvedValueOnce({
      collectionCode: 'C1',
      policyRef: 'pol',
      versionNo: 1,
      state: 'ACTIVE',
    });
    await expect(service.configure(scope, 'u1', input)).resolves.toMatchObject({
      replayed: true,
    });

    store.commitVersion.mockRejectedValueOnce(
      new Error('COLLECTION_VERSION_RACE'),
    );
    await expect(
      service.configure(scope, 'u1', { ...input, intentId: 'idem-test-3' }),
    ).rejects.toBeInstanceOf(ConflictException);

    store.commitVersion.mockRejectedValueOnce(new Error('db down'));
    await expect(
      service.configure(scope, 'u1', { ...input, intentId: 'idem-test-4' }),
    ).rejects.toThrow('db down');
  });
});
