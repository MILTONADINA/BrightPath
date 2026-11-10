import { NotFoundException } from '@nestjs/common';
import { readLeaveCustodySnapshot } from './boarding-custody-snapshot.helper';
import { computeLeaveCustodyFingerprint } from './boarding-custody-fingerprint.helper';
import { TENANT_WIDE_BOARDING_SCOPE } from './boarding-organization-scope.helper';

type Link = {
  guardian_id: string;
  relationship: string;
  can_pickup: boolean;
  custody_rights: string | null;
};

/**
 * Minimal transaction double: the snapshot reads one request row and the
 * guardian links; both reads run inside the same $transaction callback.
 */
function makePrisma(links: Link[], requestFound = true) {
  const tx = {
    exeat_requests: {
      findFirst: jest.fn(async () =>
        requestFound ? { student_id: 'student-1' } : null,
      ),
    },
    student_guardians: {
      findMany: jest.fn(async () => links),
    },
  };
  return {
    prisma: {
      $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
    },
    tx,
  };
}

const BASE_LINKS: Link[] = [
  {
    guardian_id: 'guardian-1',
    relationship: 'MOTHER',
    can_pickup: true,
    custody_rights: 'FULL',
  },
];

describe('BP-BOARDING-LEAVE-APPROVE-001 custody snapshot (US-06.5, FR-005)', () => {
  it('returns the same digest the decision compares against', async () => {
    const { prisma, tx } = makePrisma(BASE_LINKS);
    const snapshot = await readLeaveCustodySnapshot(
      prisma as never,
      'leave-1',
      'tenant-1',
      TENANT_WIDE_BOARDING_SCOPE,
    );
    const expected = await computeLeaveCustodyFingerprint(
      tx as never,
      'tenant-1',
      'student-1',
      TENANT_WIDE_BOARDING_SCOPE,
    );
    expect(snapshot.custody_snapshot_ref).toBe(expected);
    expect(snapshot.custody_snapshot_ref).toMatch(/^[0-9a-f]{64}$/);
  });

  it('BP-BOARDING-LEAVE-APPROVE-001: a changed custody fact changes the ref, so a stale ref is refused', async () => {
    const before = await readLeaveCustodySnapshot(
      makePrisma(BASE_LINKS).prisma as never,
      'leave-1',
      'tenant-1',
      TENANT_WIDE_BOARDING_SCOPE,
    );
    const after = await readLeaveCustodySnapshot(
      makePrisma([{ ...BASE_LINKS[0], can_pickup: false }]).prisma as never,
      'leave-1',
      'tenant-1',
      TENANT_WIDE_BOARDING_SCOPE,
    );
    expect(after.custody_snapshot_ref).not.toBe(before.custody_snapshot_ref);
  });

  it('returns a custody-only summary with no guardian id, name or custody value', async () => {
    const { prisma } = makePrisma([
      ...BASE_LINKS,
      {
        guardian_id: 'guardian-2',
        relationship: 'AUNT',
        can_pickup: false,
        custody_rights: null,
      },
    ]);
    const snapshot = await readLeaveCustodySnapshot(
      prisma as never,
      'leave-1',
      'tenant-1',
      TENANT_WIDE_BOARDING_SCOPE,
    );
    expect(snapshot.guardian_count).toBe(2);
    expect(snapshot.guardian_links).toEqual([
      {
        relationship: 'MOTHER',
        can_pickup: true,
        custody_rights_recorded: true,
      },
      {
        relationship: 'AUNT',
        can_pickup: false,
        custody_rights_recorded: false,
      },
    ]);
    const serialised = JSON.stringify(snapshot);
    expect(serialised).not.toContain('guardian-1');
    expect(serialised).not.toContain('FULL');
  });

  it('out-of-scope or cross-tenant request is 404 without confirming it exists', async () => {
    const { prisma, tx } = makePrisma(BASE_LINKS, false);
    await expect(
      readLeaveCustodySnapshot(
        prisma as never,
        'leave-foreign',
        'tenant-1',
        TENANT_WIDE_BOARDING_SCOPE,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.student_guardians.findMany).not.toHaveBeenCalled();
    expect(tx.exeat_requests.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'leave-foreign',
          tenant_id: 'tenant-1',
        }),
      }),
    );
  });
});
