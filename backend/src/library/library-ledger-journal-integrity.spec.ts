import { PrismaService } from '../prisma/prisma.service';
import {
  callLedger,
  unresolvedLedgerMinor,
} from './library-fine-ledger.helper';
import { double } from '../../test/support/test-double';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ACTOR = '22222222-2222-4222-8222-222222222222';
const SCHOOL = '33333333-3333-4333-8333-333333333333';
const INTENT_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const INTENT_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const INTENT_C = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

interface Row {
  id: string;
  action: string;
  resource_id: string;
  changes: Record<string, unknown>;
}
interface JsonPredicate {
  path: string[];
  equals: unknown;
}
interface Where {
  resource_id?: string;
  changes?: JsonPredicate;
  AND?: Where[];
}

function matches(row: Row, where: Where): boolean {
  const own =
    (where.resource_id === undefined ||
      where.resource_id === row.resource_id) &&
    (where.changes === undefined ||
      row.changes[where.changes.path[0]] === where.changes.equals);
  return own && (where.AND ?? []).every((part) => matches(row, part));
}

/** In-memory journal honouring predicates, id ordering, cursor, skip and take. */
function journalPrisma(rows: Row[], stored: string[] = []) {
  let seq = 0;
  return double<PrismaService>({
    audit_logs: {
      create: jest.fn(async ({ data }: { data: Omit<Row, 'id'> }) => {
        seq += 1;
        rows.push({ ...data, id: `row-${String(1_000_000 + seq)}` });
        return data;
      }),
      findMany: jest.fn(
        async ({
          where,
          take,
          cursor,
          skip,
        }: {
          where: Where;
          take?: number;
          cursor?: { id: string };
          skip?: number;
        }) => {
          const sorted = rows
            .filter((row) => matches(row, where))
            .sort((a, b) => a.id.localeCompare(b.id));
          const from = cursor
            ? sorted.findIndex((row) => row.id === cursor.id) + (skip ?? 0)
            : 0;
          return sorted.slice(
            from,
            take === undefined ? undefined : from + take,
          );
        },
      ),
    },
    library_fine_obligations: {
      findMany: jest.fn(
        async ({ where }: { where: { intent_id: { in: string[] } } }) =>
          stored
            .filter((intent) => where.intent_id.in.includes(intent))
            .map((intent_id) => ({ intent_id })),
      ),
    },
  });
}

const ctx = (intentId: string) => ({
  actor: { tenantId: TENANT, userId: ACTOR },
  operation: 'library.appeal.decide',
  input: { fineId: 'fine-1', decision: 'UPHOLD', reasoning: 'Reviewed' },
  organizationId: SCHOOL,
  intentId,
});

const lostAck = () => Promise.reject(new Error('connection reset'));

const scope = (exceptIntentId: string) => ({
  tenantId: TENANT,
  organizationId: SCHOOL,
  sourceKind: 'LOAN',
  sourceId: 'src-1',
  exceptIntentId,
});

function pendingPost(id: string, intentId: string, minorUnits: number): Row {
  return {
    id,
    action: 'library.ledger.pending',
    resource_id: intentId,
    changes: {
      organization_id: SCHOOL,
      intent_id: intentId,
      effect: 'POST_OBLIGATION',
      source_id: 'src-1',
      source_kind: 'LOAN',
      binding_digest: 'same-digest',
      amount_minor: minorUnits,
    },
  };
}

describe('library ledger journal integrity (FR-003)', () => {
  it('refuses an UPHOLD retry of an intent whose REVERSE outcome was lost', async () => {
    const rows: Row[] = [];
    const prisma = journalPrisma(rows);
    await callLedger(
      prisma,
      ctx(INTENT_A),
      'REVERSE_OBLIGATION',
      { ledger_ref: 'LED-1' },
      lostAck,
    ).catch(() => undefined);

    const release = jest.fn();
    await expect(
      callLedger(
        prisma,
        ctx(INTENT_A),
        'RELEASE_HOLD',
        { ledger_ref: 'LED-1' },
        release,
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'LIBRARY.INTENT.REUSED' }),
    });
    expect(release).not.toHaveBeenCalled();
  });

  it('still lets the same intent retry the same effect', async () => {
    const prisma = journalPrisma([]);
    await callLedger(
      prisma,
      ctx(INTENT_A),
      'REVERSE_OBLIGATION',
      { ledger_ref: 'LED-1' },
      lostAck,
    ).catch(() => undefined);
    const retry = jest.fn().mockResolvedValue('ok');
    await expect(
      callLedger(
        prisma,
        ctx(INTENT_A),
        'REVERSE_OBLIGATION',
        { ledger_ref: 'LED-1' },
        retry,
      ),
    ).resolves.toBe('ok');
  });

  it('keeps equal-payload intents separate and resolves each on its own', async () => {
    const rows = [
      pendingPost('row-1', INTENT_A, 30000),
      pendingPost('row-2', INTENT_B, 30000),
    ];
    // Intent A is stored; only B stays unresolved.
    const prisma = journalPrisma(rows, [INTENT_A]);
    await expect(unresolvedLedgerMinor(prisma, scope(INTENT_C))).resolves.toBe(
      30000,
    );
    // Neither stored: both reserve headroom.
    const both = journalPrisma(rows);
    await expect(unresolvedLedgerMinor(both, scope(INTENT_C))).resolves.toBe(
      60000,
    );
  });

  it('counts a pending effect that sits beyond the first 1000 journal rows', async () => {
    const rows: Row[] = [];
    for (let i = 0; i < 1000; i += 1) {
      const settled = pendingPost(
        `row-a${String(i).padStart(5, '0')}`,
        INTENT_A,
        10,
      );
      rows.push(settled, {
        ...settled,
        id: `row-b${String(i).padStart(5, '0')}`,
        action: 'library.ledger.refused',
      });
    }
    rows.push(pendingPost('row-z', INTENT_B, 30000));
    const prisma = journalPrisma(rows);
    await expect(unresolvedLedgerMinor(prisma, scope(INTENT_C))).resolves.toBe(
      30000,
    );
  });

  it('detects a divergent pending effect beyond the first 1000 journal rows', async () => {
    const rows: Row[] = [];
    // 500 settled pairs of the SAME digest fill the first page exactly.
    for (let i = 0; i < 500; i += 1) {
      const id = String(i).padStart(5, '0');
      const settled = pendingPost(`row-${id}-a`, INTENT_A, 10);
      rows.push(settled, {
        ...settled,
        id: `row-${id}-b`,
        action: 'library.ledger.refused',
      });
    }
    // The only unresolved attempt, for different content, is on page two.
    const divergent = pendingPost('row-z', INTENT_A, 10);
    rows.push({
      ...divergent,
      changes: { ...divergent.changes, binding_digest: 'other-digest' },
    });
    const call = jest.fn();
    await expect(
      callLedger(
        journalPrisma(rows),
        ctx(INTENT_A),
        'POST_OBLIGATION',
        { ledger_ref: 'LED-1' },
        call,
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'LIBRARY.INTENT.REUSED' }),
    });
    expect(call).not.toHaveBeenCalled();
  });
});
