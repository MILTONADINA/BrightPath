jest.mock('./school-move.helper', () => ({
  ...jest.requireActual('./school-move.helper'),
  listScopedTopology: jest.fn().mockResolvedValue({ items: [] }),
}));
jest.mock('../common/natural-key-lock.helper', () => ({
  withNaturalKeyLock: jest.fn(),
}));

import { Prisma } from '@prisma/client';
import { SchoolMoveService } from './school-move.service';
import { listScopedTopology } from './school-move.helper';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import {
  archiveUniqueConflict,
  markPairArchived,
} from './school-archive.helper';

const scope = { tenantWide: false, organizationIds: ['leaf'] };

describe('SchoolMoveService', () => {
  const service = new SchoolMoveService({} as any);

  it('topology refuses a caller without an authorization scope before reading', () => {
    expect(() => service.topology('tn', undefined, undefined)).toThrow(
      'School authorization scope is required',
    );
    expect(listScopedTopology).not.toHaveBeenCalled();
  });

  it('topology reads under the tenant and the actor scope with a bounded default page', async () => {
    await service.topology('tn', scope, 'cursor');
    expect(listScopedTopology).toHaveBeenCalledWith(
      {},
      'tn',
      scope,
      'cursor',
      25,
    );
  });

  it('move maps a unique violation (intent reused for another leaf) to an intent conflict', async () => {
    const u = new Prisma.PrismaClientKnownRequestError('u', {
      code: 'P2002',
      clientVersion: 'x',
    });
    (withNaturalKeyLock as jest.Mock).mockRejectedValue(u);
    await expect(
      service.move('tn', 'leaf', 'actor', scope, {
        intent_id: 'i1',
        destination_parent_id: 'g2',
      } as any),
    ).rejects.toMatchObject({
      response: { code: expect.stringContaining('INTENT') },
    });
  });

  it('move rethrows any other failure unchanged', async () => {
    const boom = new Error('db down');
    (withNaturalKeyLock as jest.Mock).mockRejectedValue(boom);
    await expect(
      service.move('tn', 'leaf', 'actor', scope, {
        intent_id: 'i1',
        destination_parent_id: 'g2',
      } as any),
    ).rejects.toBe(boom);
  });
});

describe('school archive helpers', () => {
  const at = new Date('2026-05-01T00:00:00Z');
  const tx = (profile: number, orgs: number): any => ({
    schools: { updateMany: jest.fn().mockResolvedValue({ count: profile }) },
    organizations: { updateMany: jest.fn().mockResolvedValue({ count: orgs }) },
  });

  it('markPairArchived archives profile and leaf together, scoped to the tenant, compare-and-set on not-archived', async () => {
    const t = tx(1, 1);
    await expect(
      markPairArchived(t, 'tn', 'leaf', 'school', at),
    ).resolves.toBeUndefined();
    expect(t.schools.updateMany.mock.calls[0][0].where).toEqual({
      id: 'school',
      organization_id: 'leaf',
      tenant_id: 'tn',
      archived_at: null,
    });
    expect(t.organizations.updateMany.mock.calls[0][0].where).toEqual({
      id: 'leaf',
      tenant_id: 'tn',
      archived_at: null,
    });
  });

  it('markPairArchived throws so the transaction rolls back when either side missed', async () => {
    await expect(
      markPairArchived(tx(0, 1), 'tn', 'leaf', 'school', at),
    ).rejects.toMatchObject({
      response: { code: expect.stringContaining('ARCHIVE') },
    });
    await expect(
      markPairArchived(tx(1, 0), 'tn', 'leaf', 'school', at),
    ).rejects.toMatchObject({
      response: { code: expect.stringContaining('ARCHIVE') },
    });
  });

  it('archiveUniqueConflict tells intent reuse from a twin archive by the violated constraint', () => {
    const err = (target: unknown) =>
      new Prisma.PrismaClientKnownRequestError('u', {
        code: 'P2002',
        clientVersion: 'x',
        meta: { target },
      });
    expect(
      archiveUniqueConflict(err(['tenant_id', 'intent_id'])).message,
    ).toContain('IDEMPOTENCY_KEY_REUSED');
    expect(archiveUniqueConflict(err(['school_id'])).message).toContain(
      'concurrent archive',
    );
    expect(
      archiveUniqueConflict(
        new Prisma.PrismaClientKnownRequestError('u', {
          code: 'P2002',
          clientVersion: 'x',
        }),
      ).message,
    ).toContain('concurrent archive');
  });
});
