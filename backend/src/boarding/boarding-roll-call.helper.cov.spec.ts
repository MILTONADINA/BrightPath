import { BadRequestException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { getRollCall, submitRollCall } from './boarding-roll-call.helper';

const TENANT = 'tenant-1';
const ORG = 'school-1';
const SCOPE = { tenantWide: false, organizationIds: [ORG] };
const ROLL = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';

describe('roll call helper edges', () => {
  it('rejects a limit outside 1..100 and a non-uuid cursor', async () => {
    const prisma = {} as never;
    await expect(
      getRollCall(prisma, TENANT, SCOPE, ROLL, { limit: 0 }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      getRollCall(prisma, TENANT, SCOPE, ROLL, { after: 'not-a-learner' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('keeps a stale submission when the version compare-and-set loses', async () => {
    const roll = {
      id: ROLL,
      organization_id: ORG,
      version: 1,
      dormitory_id: 'dorm-1',
    };
    const tx = {
      boarding_roll_calls: {
        findFirst: jest.fn(async () => roll),
        updateMany: jest.fn(async () => ({ count: 0 })),
      },
      boarding_roll_call_submissions: {
        findFirst: jest.fn(async () => null),
        create: jest.fn(async () => ({ id: 'sub-1' })),
      },
      boarding_roll_call_entries: {
        count: jest.fn(async () => 2),
      },
    };
    const prisma = {
      $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    const dto = {
      base_version: 1,
      intent_id: 'idem-test-1',
      entries: [
        {
          learner_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2',
          status: 'PRESENT',
        },
        {
          learner_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1',
          status: 'UNMARKED',
        },
      ],
    };
    const result = await submitRollCall(
      prisma as never,
      TENANT,
      SCOPE,
      'actor-1',
      ROLL,
      dto as never,
    ).catch((e: unknown) => e);
    expect(result).toBeInstanceOf(DomainException);
    expect((result as DomainException).code).toBe(
      ErrorCode.BOARDING_ROLL_CALL_STALE_ROSTER,
    );
    expect(tx.boarding_roll_call_submissions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ outcome: 'STALE', roll_call_id: ROLL }),
      }),
    );
  });
});
