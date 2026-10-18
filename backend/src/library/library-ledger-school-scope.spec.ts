import { PrismaService } from '../prisma/prisma.service';
import { callLedger } from './library-fine-ledger.helper';
import { double } from '../../test/support/test-double';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ACTOR = '22222222-2222-4222-8222-222222222222';
const SCHOOL_A = '33333333-3333-4333-8333-333333333333';
const SCHOOL_B = '44444444-4444-4444-8444-444444444444';
const INTENT = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

interface Row {
  action: string;
  resource_id: string;
  changes: Record<string, unknown>;
}

/** In-memory journal honouring the tenant, resource_id and JSON-path predicates. */
function journalPrisma(rows: Row[]) {
  const matches = (row: Row, where: Record<string, unknown>): boolean => {
    const json = where.changes as
      { path: string[]; equals: unknown } | undefined;
    return (
      (where.resource_id === undefined ||
        where.resource_id === row.resource_id) &&
      (json === undefined || row.changes[json.path[0]] === json.equals)
    );
  };
  return double<PrismaService>({
    audit_logs: {
      create: jest.fn(async ({ data }: { data: Row }) => {
        rows.push(data);
        return data;
      }),
      findMany: jest.fn(async ({ where }: { where: Record<string, unknown> }) =>
        rows.filter((row) => matches(row, where)),
      ),
    },
  });
}

const ctx = (organizationId: string) => ({
  actor: { tenantId: TENANT, userId: ACTOR },
  operation: 'library.appeal.decide',
  input: { fineId: 'fine-1', decision: 'UPHOLD', reasoning: 'Reviewed' },
  organizationId,
  intentId: INTENT,
});

describe('library ledger journal is read per school (INV-TENANCY-002)', () => {
  it('does not let school A pending fact with other content block school B on the same intent id', async () => {
    const rows: Row[] = [];
    const prisma = journalPrisma(rows);
    const pending = new Promise<never>(() => undefined);
    jest.useFakeTimers();
    const stuck = callLedger(
      prisma,
      ctx(SCHOOL_A),
      'RELEASE_HOLD',
      { ledger_ref: 'LED-A' },
      () => pending,
    );
    const stuckOutcome = stuck.catch((error: unknown) => error);
    await jest.advanceTimersByTimeAsync(10_000);
    jest.useRealTimers();
    await stuckOutcome;
    expect(rows.map((r) => r.action)).toEqual(['library.ledger.pending']);

    const call = jest.fn().mockResolvedValue('ok');
    await expect(
      callLedger(
        prisma,
        ctx(SCHOOL_B),
        'RELEASE_HOLD',
        { ledger_ref: 'LED-B' },
        call,
      ),
    ).resolves.toBe('ok');
    expect(call).toHaveBeenCalledTimes(1);
  });

  it('still blocks the same school with different content', async () => {
    const rows: Row[] = [];
    const prisma = journalPrisma(rows);
    jest.useFakeTimers();
    const first = callLedger(
      prisma,
      ctx(SCHOOL_A),
      'RELEASE_HOLD',
      { ledger_ref: 'LED-A' },
      () => new Promise<never>(() => undefined),
    ).catch((error: unknown) => error);
    await jest.advanceTimersByTimeAsync(10_000);
    jest.useRealTimers();
    await first;

    await expect(
      callLedger(
        prisma,
        ctx(SCHOOL_A),
        'RELEASE_HOLD',
        { ledger_ref: 'LED-OTHER' },
        jest.fn(),
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'LIBRARY.INTENT.REUSED' }),
    });
  });
});
