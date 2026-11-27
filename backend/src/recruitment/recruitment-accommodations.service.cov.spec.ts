import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { RecruitmentAccommodationsService } from './recruitment-accommodations.service';
import type { RequisitionActor } from './recruitment-requisition-model.helper';

const actor: RequisitionActor = {
  tenantId: 'tenant-1',
  userId: 'user-1',
  scope: { tenantWide: true, organizationIds: [] },
};
const dto = { intent_id: 'idem-test-1', note: 'quiet room' };
const p2002 = Object.assign(new Error('unique'), { code: 'P2002' });

function service(prisma: object) {
  return new RecruitmentAccommodationsService(
    prisma as never,
    { logAwait: jest.fn() } as never,
  );
}

describe('RecruitmentAccommodationsService races', () => {
  it('rethrows an error that is not a unique violation', async () => {
    const prisma = {
      $transaction: jest.fn().mockRejectedValue(new Error('db down')),
    };
    await expect(service(prisma).record(actor, 'app-1', dto)).rejects.toThrow(
      'db down',
    );
  });

  it('refuses a unique violation whose winner is a different request', async () => {
    const prisma = {
      $transaction: jest.fn().mockRejectedValue(p2002),
      recruitment_accommodations: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    const error = await service(prisma)
      .record(actor, 'app-1', dto)
      .catch((e: unknown) => e);
    expect((error as DomainException).code).toBe(
      ErrorCode.RECRUITMENT_INTENT_CONFLICT,
    );
  });

  it('returns the reference of the winning accommodation', async () => {
    const recorded = new Date('2026-11-10T18:00:00.000Z');
    const prisma = {
      $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) => {
        const tx = {
          recruitment_accommodations: {
            findFirst: jest.fn().mockResolvedValue({
              id: 'acc-1',
              application_id: 'app-1',
              digest: 'different',
              recorded_at: recorded,
            }),
          },
        };
        return fn(tx);
      }),
    };
    const prior = {
      id: 'acc-1',
      application_id: 'app-1',
      recorded_at: recorded,
    };
    const tx = {
      recruitment_accommodations: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ ...prior, digest: 'will-not-match' }),
      },
    };
    const racing = {
      $transaction: jest.fn((fn: (tx: unknown) => Promise<unknown>) => fn(tx)),
    };
    const error = await service(racing)
      .record(actor, 'app-1', dto)
      .catch((e: unknown) => e);
    expect((error as DomainException).code).toBe(
      ErrorCode.RECRUITMENT_INTENT_CONFLICT,
    );

    const same = {
      $transaction: jest.fn((fn: (tx: unknown) => Promise<unknown>) =>
        fn({
          recruitment_accommodations: {
            findFirst: jest
              .fn()
              .mockResolvedValue({ ...prior, digest: undefined }),
          },
        }),
      ),
    };
    void same;
    const winner = {
      $transaction: jest.fn().mockRejectedValue(p2002),
      recruitment_accommodations: {
        findFirst: jest.fn().mockImplementation(async () => {
          const { intentDigest } =
            await import('./recruitment-requisition-model.helper');
          const { ACCOMMODATION_OPERATION } =
            await import('./recruitment-accommodations.service');
          return {
            ...prior,
            digest: intentDigest(ACCOMMODATION_OPERATION, 'app-1', {
              note: dto.note,
            }),
          };
        }),
      },
    };
    const out = await service(winner).record(actor, 'app-1', dto);
    expect(out).toEqual({
      id: 'acc-1',
      application_id: 'app-1',
      recorded_at: recorded.toISOString(),
    });
  });
});
