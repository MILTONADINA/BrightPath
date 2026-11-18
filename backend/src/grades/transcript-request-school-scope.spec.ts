import { NotFoundException } from '@nestjs/common';
import { TranscriptFeeService } from './transcript-fee.service';
import { RecordTranscriptFeeDto } from './dto/transcript-fee.dto';

/**
 * ADR-006 school scope for transcript requests (migration 20261110151247). The fake
 * applies the request `where` clause it is given, so the predicate itself decides
 * whether a sibling school's request is found. A sibling-school request must be the
 * same 404 as a request that does not exist.
 */

const INTENT = '7a2d4c9e-1b3f-4d5a-8e6c-2f3a4b5c6d7e';
const REQUEST = '3b9e5d1a-2c4f-4a7b-9d8e-1f2a3b4c5d6e';
const TENANT = 'tenant-A';
const SCHOOL_A = 'school-A';
const SCHOOL_B = 'school-B';
const REGISTRAR = 'registrar-1';

const dto = {
  intent_id: INTENT,
  amount: '500.00',
  currency: 'KES',
  minor_unit_exponent: 2,
  schedule_version: 1,
} as RecordTranscriptFeeDto;

type Where = Record<string, unknown>;

function matches(row: Record<string, unknown>, where: Where): boolean {
  return Object.entries(where).every(([key, expected]) => {
    if (expected && typeof expected === 'object' && 'in' in expected) {
      return (expected as { in: unknown[] }).in.includes(row[key]);
    }
    return row[key] === expected;
  });
}

function setup(
  roleRows: Array<{ role: string; organization_id: string | null }>,
) {
  const requests = [
    {
      id: REQUEST,
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      student_id: 'student-1',
    },
  ];
  const findRequest = jest.fn(({ where }: { where: Where }) =>
    Promise.resolve(requests.find((row) => matches(row, where)) ?? null),
  );
  const tx = {
    user_roles: { findMany: jest.fn().mockResolvedValue(roleRows) },
    transcript_requests: { findFirst: findRequest },
    transcript_fee_obligations: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(({ data }) => Promise.resolve({ id: 'fee-1', ...data })),
    },
  };
  const prisma = {
    transcript_fee_obligations: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    $transaction: jest.fn((fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const service = new TranscriptFeeService(prisma as never, audit as never);
  return { service, findRequest, tx };
}

describe('ADR-006 transcript request school scope (fee route)', () => {
  it('a sibling-school request in the same tenant is the same 404 as a missing one', async () => {
    const { service, findRequest, tx } = setup([
      { role: 'registrar', organization_id: SCHOOL_B },
    ]);

    const sibling = service.recordObligation(REQUEST, TENANT, REGISTRAR, dto);
    await expect(sibling).rejects.toThrow(NotFoundException);
    await expect(sibling).rejects.toThrow('Transcript request not found');

    const missing = service.recordObligation(
      'no-such-request',
      TENANT,
      REGISTRAR,
      dto,
    );
    await expect(missing).rejects.toThrow(NotFoundException);
    await expect(missing).rejects.toThrow('Transcript request not found');

    expect(findRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: REQUEST,
          tenant_id: TENANT,
          organization_id: { in: [SCHOOL_B] },
        }),
      }),
    );
    expect(tx.transcript_fee_obligations.create).not.toHaveBeenCalled();
  });

  it('a request in the actor school is found and the obligation is recorded', async () => {
    const { service, tx } = setup([
      { role: 'registrar', organization_id: SCHOOL_A },
    ]);

    await service.recordObligation(REQUEST, TENANT, REGISTRAR, dto);

    expect(tx.transcript_fee_obligations.create).toHaveBeenCalledTimes(1);
  });

  it('a tenant-wide staff row reaches the request without a school list', async () => {
    const { service, findRequest } = setup([
      { role: 'registrar', organization_id: null },
    ]);

    await service.recordObligation(REQUEST, TENANT, REGISTRAR, dto);

    expect(findRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.not.objectContaining({
          organization_id: expect.anything(),
        }),
      }),
    );
  });

  it('a caller with no staff role is refused before any request is read', async () => {
    const { service, findRequest } = setup([
      { role: 'student', organization_id: SCHOOL_A },
    ]);

    await expect(
      service.recordObligation(REQUEST, TENANT, REGISTRAR, dto),
    ).rejects.toThrow(
      'No staff role authorizes this school-scoped transcript request',
    );
    expect(findRequest).not.toHaveBeenCalled();
  });
});
