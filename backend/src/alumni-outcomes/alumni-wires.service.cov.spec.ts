import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { AlumniWiresService } from './alumni-wires.service';
import { requestDigest } from './alumni-outcomes-intent.helper';

const ctx = {
  tenantId: 'tenant-1',
  organizationId: 'school-1',
  actorId: 'actor-1',
};
const request = {
  country_code: 'not-a-code',
  currency: 'USD',
  amount_minor: '100',
};
const digest = requestDigest(request);

function row(state: string) {
  return {
    id: 'w1',
    intent_id: 'idem-test-1',
    state,
    denial_reasons: ['WIRE_SETTLEMENT_DISABLED'],
    reconciliation_ref: null,
    request_digest: digest,
    currency: 'USD',
    amount_minor: { toString: () => '100' },
  };
}

describe('AlumniWiresService edges', () => {
  it('records a denial, replays it, and reconciles a non-denied attempt', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(row('DENIED'))
      .mockResolvedValueOnce(row('INDETERMINATE'));
    const create = jest.fn().mockResolvedValue(row('DENIED'));
    const publicationRead = jest.fn().mockResolvedValue(null);
    const prisma = {
      alumni_wire_attempts: { findFirst },
      $transaction: jest.fn(async (fn: (tx: unknown) => unknown) =>
        fn({
          alumni_evidence_publications: { findFirst: publicationRead },
          alumni_wire_attempts: { create },
          audit_logs: { create: jest.fn() },
        }),
      ),
    };
    const service = new AlumniWiresService(prisma as never);
    const dto = {
      ...request,
      intent_id: 'idem-test-1',
      organization_id: 'school-1',
    } as never;
    await expect(service.initiate(ctx, dto)).rejects.toBeInstanceOf(
      DomainException,
    );
    // An unusable country code never reaches the published prerequisites.
    expect(publicationRead).not.toHaveBeenCalled();
    await expect(service.initiate(ctx, dto)).rejects.toBeInstanceOf(
      DomainException,
    );
    await expect(service.reconcile(ctx, 'idem-test-1')).resolves.toMatchObject({
      state: 'INDETERMINATE',
      amount_minor: '100',
      reconciliation_open: true,
    });
  });

  it('rethrows a non-unique error, a race with no row, and a missing reconcile', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    const tx = {
      alumni_evidence_publications: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      alumni_wire_prerequisites: { findFirst: jest.fn() },
      alumni_wire_attempts: { create: jest.fn().mockResolvedValue(row('X')) },
      audit_logs: { create: jest.fn() },
    };
    /** The transaction body runs, then the write is refused. */
    const failingWith =
      (error: Error) => async (fn: (db: typeof tx) => unknown) => {
        await fn(tx);
        throw error;
      };
    const prisma = {
      alumni_wire_attempts: { findFirst },
      $transaction: jest
        .fn()
        .mockImplementationOnce(failingWith(new Error('db down')))
        .mockImplementationOnce(
          failingWith(
            new Prisma.PrismaClientKnownRequestError('dup', {
              code: 'P2002',
              clientVersion: 'test',
            }),
          ),
        ),
    };
    const service = new AlumniWiresService(prisma as never);
    const dto = {
      country_code: 'KE',
      currency: 'KES',
      amount_minor: '100',
      intent_id: 'idem-test-1',
      organization_id: 'school-1',
    } as never;
    await expect(service.initiate(ctx, dto)).rejects.toThrow('db down');
    await expect(service.initiate(ctx, dto)).rejects.toBeInstanceOf(
      Prisma.PrismaClientKnownRequestError,
    );
    // FR-018: only the latest publication of this school, country and currency
    // is asked for; with none, no prerequisite row is read at all.
    expect(tx.alumni_evidence_publications.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant-1',
        organization_id: 'school-1',
        family: 'WIRE_PREREQUISITE',
        subject_key: 'KE:KES',
      },
      orderBy: { version: 'desc' },
    });
    expect(tx.alumni_wire_prerequisites.findFirst).not.toHaveBeenCalled();
    await expect(service.reconcile(ctx, 'missing')).rejects.toBeInstanceOf(
      DomainException,
    );
  });

  it('returns the raced row when the unique insert loses', async () => {
    const raced = {
      ...row('INDETERMINATE'),
      request_digest: requestDigest({
        country_code: 'KE',
        currency: 'USD',
        amount_minor: '100',
      }),
    };
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(raced);
    const prisma = {
      alumni_wire_attempts: { findFirst },
      alumni_wire_prerequisites: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      $transaction: jest.fn().mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('dup', {
          code: 'P2002',
          clientVersion: 'test',
        }),
      ),
    };
    const service = new AlumniWiresService(prisma as never);
    const dto = {
      country_code: 'KE',
      currency: 'USD',
      amount_minor: '100',
      intent_id: 'idem-test-1',
      organization_id: 'school-1',
    } as never;
    await expect(service.initiate(ctx, dto)).resolves.toMatchObject({
      state: 'INDETERMINATE',
    });
  });
});
