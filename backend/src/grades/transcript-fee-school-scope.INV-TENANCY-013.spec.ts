import { NotFoundException } from '@nestjs/common';
import { TranscriptFeeService } from './transcript-fee.service';
import { TranscriptFeeAccessService } from './transcript-fee-access.service';

/**
 * INV-TENANCY-013 (ADR-006 leaf scope) for the transcript fee READ routes:
 * GET :id/fee-obligations/current, GET :id/retrieval-access and
 * GET students/:studentId/fee-total. The write route already scopes the request
 * (transcript-request-school-scope.spec.ts); the reads must carry the same
 * school predicate, so a sibling-school request is the same 404 as a missing
 * one and a sibling-school student totals nothing.
 */

const TENANT = 'tenant-A';
const SCHOOL_A = 'school-A';
const SCHOOL_B = 'school-B';
const REQUEST = 'request-1';
const STUDENT = 'student-1';
const REGISTRAR = 'registrar-1';

type Where = Record<string, unknown>;
type Row = Record<string, unknown>;

function matches(row: Row, where: Where): boolean {
  return Object.entries(where).every(([key, expected]) => {
    if (expected && typeof expected === 'object' && 'in' in expected) {
      return (expected as { in: unknown[] }).in.includes(row[key]);
    }
    return row[key] === expected;
  });
}

function setup(callerOrg: string | null) {
  const requests: Row[] = [
    {
      id: REQUEST,
      tenant_id: TENANT,
      organization_id: SCHOOL_B,
      student_id: STUDENT,
    },
  ];
  const obligations: Row[] = [
    {
      id: 'fee-1',
      tenant_id: TENANT,
      request_id: REQUEST,
      amount: '500.00',
      currency: 'KES',
      schedule_version: 1,
    },
  ];
  const pick = (rows: Row[], where: Where) =>
    rows.filter((row) => matches(row, where));
  const prisma = {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'registrar', organization_id: callerOrg }]),
    },
    transcript_requests: {
      findFirst: jest.fn(({ where }: { where: Where }) =>
        Promise.resolve(pick(requests, where)[0] ?? null),
      ),
      findMany: jest.fn(({ where }: { where: Where }) =>
        Promise.resolve(pick(requests, where)),
      ),
    },
    transcript_fee_obligations: {
      findFirst: jest.fn(({ where }: { where: Where }) =>
        Promise.resolve(pick(obligations, where)[0] ?? null),
      ),
      findMany: jest.fn(({ where }: { where: Where }) =>
        Promise.resolve(pick(obligations, where)),
      ),
    },
  };
  const audit = { logAwait: jest.fn() };
  return {
    fees: new TranscriptFeeService(prisma as never, audit as never),
    access: new TranscriptFeeAccessService(prisma as never),
  };
}

describe('transcript fee reads carry the school predicate (INV-TENANCY-013)', () => {
  it('current obligation: a sibling-school request is the same 404 as a missing one', async () => {
    const { fees } = setup(SCHOOL_A);
    const sibling = fees.getCurrentObligation(REQUEST, TENANT, REGISTRAR);
    await expect(sibling).rejects.toThrow(NotFoundException);
    await expect(sibling).rejects.toThrow(
      'No fee obligation is recorded for this request',
    );
    await expect(
      fees.getCurrentObligation('no-such-request', TENANT, REGISTRAR),
    ).rejects.toThrow('No fee obligation is recorded for this request');
  });

  it('retrieval access: a sibling-school request is the same 404 as a missing one', async () => {
    const { access } = setup(SCHOOL_A);
    const sibling = access.decideRetrievalAccess(
      REQUEST,
      TENANT,
      REGISTRAR,
      false,
    );
    await expect(sibling).rejects.toThrow(NotFoundException);
    await expect(sibling).rejects.toThrow('Transcript request not found');
  });

  it('fee total: a sibling-school student totals nothing', async () => {
    const { access } = setup(SCHOOL_A);
    await expect(
      access.totalCurrentObligations(STUDENT, TENANT, REGISTRAR),
    ).resolves.toEqual({ currency: null, amount: null, request_count: 0 });
  });

  it('control: an in-school registrar reads all three', async () => {
    const { fees, access } = setup(SCHOOL_B);
    await expect(
      fees.getCurrentObligation(REQUEST, TENANT, REGISTRAR),
    ).resolves.toMatchObject({ id: 'fee-1' });
    await expect(
      access.decideRetrievalAccess(REQUEST, TENANT, REGISTRAR, false),
    ).resolves.toMatchObject({
      request_id: REQUEST,
      fee_status: 'outstanding',
    });
    await expect(
      access.totalCurrentObligations(STUDENT, TENANT, REGISTRAR),
    ).resolves.toEqual({ currency: 'KES', amount: '500.00', request_count: 1 });
  });

  it('control: a tenant-wide registrar reads a request in any school', async () => {
    const { access } = setup(null);
    await expect(
      access.totalCurrentObligations(STUDENT, TENANT, REGISTRAR),
    ).resolves.toMatchObject({ request_count: 1 });
  });
});
