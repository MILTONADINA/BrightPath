import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import {
  auditInTx,
  holdsCapability,
  isUniqueViolation,
  nowOf,
  scopedOrganizationIds,
  serializable,
} from './alumni-event-model.helper';

const ctx = {
  tenantId: 'tenant-test-1',
  actorUserId: 'user-test-1',
  scope: { tenantWide: false, organizationIds: ['org-test-1'] },
};

describe('alumni event model edges', () => {
  it('uses the injected clock and refuses a tenant-wide scope', () => {
    const now = new Date('2026-01-02T00:00:00Z');
    expect(nowOf({ now: () => now } as never)).toBe(now);
    expect(nowOf({} as never)).toBeInstanceOf(Date);
    expect(() =>
      scopedOrganizationIds({
        ...ctx,
        scope: { tenantWide: true, organizationIds: ['org-test-1'] },
      } as never),
    ).toThrow();
    expect(scopedOrganizationIds(ctx as never)).toEqual(['org-test-1']);
  });

  it('audits inside the transaction and answers capability by leaf', async () => {
    const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
    await auditInTx({ audit } as never, {} as never, ctx as never, {
      action: 'CREATE',
      resourceType: 'alumni.event',
      resourceId: 'evt-1',
      organizationId: 'org-test-1',
    });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({ changes: {}, schoolId: 'org-test-1' }),
      { tx: {} },
    );
    const grants = {
      schoolsHolding: jest.fn().mockResolvedValue(['org-test-1']),
    };
    await expect(
      holdsCapability(
        { grants } as never,
        { ...ctx, actorUserId: null } as never,
        'alumni.event.publish' as never,
        'org-test-1',
      ),
    ).resolves.toBe(false);
    await expect(
      holdsCapability(
        { grants } as never,
        ctx as never,
        'alumni.event.publish' as never,
        'org-test-1',
      ),
    ).resolves.toBe(true);
    expect(grants.schoolsHolding).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: 'tenant-test-1',
        principalId: 'user-test-1',
      }),
    );
  });

  it('turns a serialization failure into a retryable refusal', async () => {
    const error = new Prisma.PrismaClientKnownRequestError('ser', {
      code: 'P2034',
      clientVersion: '5.0.0',
    });
    const deps = {
      prisma: { $transaction: jest.fn().mockRejectedValue(error) },
    };
    await expect(serializable(deps as never, jest.fn())).rejects.toMatchObject({
      response: { code: ErrorCode.ALUMNI_EVENT_CONCURRENT_CONFLICT },
    });
    expect(isUniqueViolation(error)).toBe(false);
    expect(
      isUniqueViolation(
        new Prisma.PrismaClientKnownRequestError('u', {
          code: 'P2002',
          clientVersion: '5.0.0',
        }),
      ),
    ).toBe(true);
    deps.prisma.$transaction.mockRejectedValue(new Error('other'));
    await expect(serializable(deps as never, jest.fn())).rejects.toThrow(
      'other',
    );
  });
});
