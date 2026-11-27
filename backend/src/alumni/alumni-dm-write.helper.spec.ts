import { Prisma } from '@prisma/client';
import {
  alumniDmAudit,
  isUniqueViolation,
  leafWhere,
  replayOrCreate,
} from './alumni-dm-write.helper';

const scope = { tenantId: 't1', organizationId: 'org-1', actorId: 'u1' };
const p2002 = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });

describe('alumni-dm-write.helper', () => {
  it('leafWhere predicates tenant and leaf', () => {
    expect(leafWhere(scope)).toEqual({
      tenant_id: 't1',
      organization_id: 'org-1',
    });
  });

  it('alumniDmAudit writes an opaque scoped audit fact', async () => {
    const create = jest.fn().mockResolvedValue({ id: 'a' });
    await alumniDmAudit(
      { audit_logs: { create } } as never,
      scope,
      'act',
      'res',
      'r1',
    );
    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: 't1',
        school_id: 'org-1',
        user_id: 'u1',
        action: 'act',
        resource_type: 'res',
        resource_id: 'r1',
        changes: {},
        status: 'success',
      }),
    });
  });

  it('isUniqueViolation only matches P2002', () => {
    expect(isUniqueViolation(p2002())).toBe(true);
    expect(
      isUniqueViolation(
        new Prisma.PrismaClientKnownRequestError('x', {
          code: 'P2025',
          clientVersion: 'x',
        }),
      ),
    ).toBe(false);
    expect(isUniqueViolation(new Error('x'))).toBe(false);
  });

  describe('replayOrCreate', () => {
    it('returns the prior row without creating', async () => {
      const create = jest.fn();
      await expect(replayOrCreate(async () => 'prior', create)).resolves.toBe(
        'prior',
      );
      expect(create).not.toHaveBeenCalled();
    });

    it('creates when no prior row', async () => {
      await expect(
        replayOrCreate(
          async () => null,
          async () => 'new',
        ),
      ).resolves.toBe('new');
    });

    it('re-reads the winner after a unique race', async () => {
      const find = jest
        .fn()
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce('winner');
      await expect(
        replayOrCreate(find, async () => {
          throw p2002();
        }),
      ).resolves.toBe('winner');
    });

    it('rethrows a unique violation when no winner is found', async () => {
      const e = p2002();
      await expect(
        replayOrCreate(
          async () => null,
          async () => {
            throw e;
          },
        ),
      ).rejects.toBe(e);
    });

    it('rethrows other errors', async () => {
      const e = new Error('boom');
      await expect(
        replayOrCreate(
          async () => null,
          async () => {
            throw e;
          },
        ),
      ).rejects.toBe(e);
    });
  });
});
