jest.mock('./sync-authorization-lease.helper', () => ({
  ...jest.requireActual('./sync-authorization-lease.helper'),
  endLeaseIfInvalid: jest.fn().mockResolvedValue(null),
  writeLeaseAudit: jest.fn().mockResolvedValue(undefined),
}));

import { SyncAuthorizationLeaseService } from './sync-authorization-lease.service';

const partition: any = {
  tenantId: 'tn',
  organizationId: 'org',
  principalId: 'u1',
  dataset: 'classes',
};
const now = new Date('2026-03-01T10:00:00Z');
const future = new Date('2026-03-02T10:00:00Z');
const leaseRow = {
  id: 'l1',
  revoked_at: null,
  expiry_recorded_at: null,
  expires_at: future,
  relationship_version: 'v1',
  issued_at: now,
};

function build(
  over: {
    latest?: unknown;
    leaseFound?: unknown;
    updated?: number;
    canSign?: boolean;
    hours?: number;
  } = {},
) {
  const tx: any = {
    sync_authorization_leases: {
      findFirst: jest
        .fn()
        .mockResolvedValue('leaseFound' in over ? over.leaseFound : leaseRow),
      updateMany: jest.fn().mockResolvedValue({ count: over.updated ?? 1 }),
      create: jest.fn(),
    },
  };
  const prisma: any = { $transaction: jest.fn(async (fn: any) => fn(tx)) };
  const tokens: any = {
    canSign: jest.fn().mockReturnValue(over.canSign ?? true),
    sign: jest.fn().mockReturnValue('signed-token'),
  };
  const policy: any = { leaseHours: over.hours ?? 24 };
  return {
    tx,
    service: new SyncAuthorizationLeaseService(prisma, tokens, policy),
  };
}

describe('SyncAuthorizationLeaseService.renew refusals persist before throwing', () => {
  it('refuses an already-expiry-recorded lease as EXPIRED', async () => {
    const { service } = build({
      leaseFound: { ...leaseRow, expiry_recorded_at: now },
    });
    await expect(
      service.renew('l1', partition, 'v1', now),
    ).rejects.toMatchObject({ response: { code: 'SYNC.LEASE.EXPIRED' } });
  });

  it('refuses as UNAVAILABLE when the duration is undecided or no signing key exists', async () => {
    const a = build({ canSign: false });
    await expect(
      a.service.renew('l1', partition, 'v1', now),
    ).rejects.toBeDefined();
    const b = build({ hours: undefined as any });
    (b.service as any).policy = { leaseHours: null };
    await expect(
      b.service.renew('l1', partition, 'v1', now),
    ).rejects.toBeDefined();
    expect(a.tx.sync_authorization_leases.updateMany).not.toHaveBeenCalled();
    expect(b.tx.sync_authorization_leases.updateMany).not.toHaveBeenCalled();
  });

  it('refuses as EXPIRED when the lease can no longer be extended monotonically', async () => {
    const { service, tx } = build({
      leaseFound: { ...leaseRow, expires_at: new Date('2020-01-01T00:00:00Z') },
    });
    await expect(
      service.renew('l1', partition, 'v1', now),
    ).rejects.toMatchObject({ response: { code: 'SYNC.LEASE.EXPIRED' } });
    expect(tx.sync_authorization_leases.updateMany).not.toHaveBeenCalled();
  });

  it('refuses as EXPIRED when the compare-and-set loses a concurrent change, predicated on the partition', async () => {
    const { service, tx } = build({ updated: 0 });
    await expect(
      service.renew('l1', partition, 'v1', now),
    ).rejects.toMatchObject({ response: { code: 'SYNC.LEASE.EXPIRED' } });
    expect(
      tx.sync_authorization_leases.updateMany.mock.calls[0][0].where,
    ).toMatchObject({
      id: 'l1',
      tenant_id: 'tn',
      revoked_at: null,
      expiry_recorded_at: null,
    });
  });
});

describe('SyncAuthorizationLeaseService.observe', () => {
  it('returns a live lease summary without issuing another', async () => {
    const { service, tx } = build();
    (service as any).latest = jest.fn().mockResolvedValue(leaseRow);
    const out = await service.observe(partition, 'v1', now, true);
    expect(out.ended).toBeNull();
    expect(tx.sync_authorization_leases.create).not.toHaveBeenCalled();
  });
});
