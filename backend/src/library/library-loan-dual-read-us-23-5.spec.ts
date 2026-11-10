import { returnLibraryBook } from './library-return.helper';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * US-23.5 / BP-LIBRARY-LOAN-DUAL-READ-001: a copy-bound loan whose title has no
 * legacy library_books row is returned through its copy. The return appends one
 * `returned` custody event in its transaction, releases no legacy counter, and a
 * duplicate return replays the first result. The loan itself is committed by
 * library-loan-fr-017.spec.ts (US-23.5 dual-read case).
 */
const TENANT = 'tenant-us235';
const SCHOOL = 'org-us235';
const ACTOR = 'user-us235';
const LOAN = 'loan-us235';
const COPY = 'copy-us235';

type Row = Record<string, unknown>;

function fakeReturnDb() {
  const copy: Row = {
    id: COPY,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    title_id: 'title-us235',
    condition: 'good',
    status: 'available',
    custody_version: 2,
  };
  const loan: Row = {
    id: LOAN,
    tenant_id: TENANT,
    book_id: null,
    copy_id: COPY,
    borrower_id: '11111111-1111-4111-8111-111111111111',
    borrower_type: 'student',
    borrowed_date: new Date('2026-11-01'),
    due_date: new Date('2026-12-01'),
    returned_date: null,
    fine_amount: null,
  };
  const facts: Row[] = [];
  const custody: Row[] = [];
  const audits: Row[] = [];
  const legacyCounterWrites: unknown[] = [];
  const tx = {
    library_borrowings: {
      findFirst: jest.fn(async () => ({
        ...loan,
        library_books: null,
        library_copies: copy,
      })),
      updateMany: jest.fn(async ({ data }: { data: Row }) => {
        if (loan.returned_date !== null) return { count: 0 };
        Object.assign(loan, data);
        return { count: 1 };
      }),
    },
    library_copies: {
      findFirst: jest.fn(async () => ({ ...copy })),
      updateMany: jest.fn(
        async ({ where, data }: { where: Row; data: Row }) => {
          if (where.custody_version !== copy.custody_version) {
            return { count: 0 };
          }
          Object.assign(copy, data);
          return { count: 1 };
        },
      ),
    },
    library_copy_custody: {
      create: jest.fn(async ({ data }: { data: Row }) => {
        custody.push(data);
        return data;
      }),
    },
    library_return_facts: {
      create: jest.fn(async ({ data }: { data: Row }) => {
        facts.push(data);
        return data;
      }),
      findFirst: jest.fn(async () => facts[0] ?? null),
    },
    audit_logs: {
      create: jest.fn(async ({ data }: { data: Row }) => {
        audits.push(data);
        return data;
      }),
    },
    $executeRaw: jest.fn(async () => {
      legacyCounterWrites.push(true);
      return 1;
    }),
  };
  const prisma = {
    tenants: { findUnique: jest.fn(async () => ({ timezone: 'UTC' })) },
    $transaction: jest.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)),
  };
  return {
    prisma,
    tx,
    loan,
    copy,
    facts,
    custody,
    audits,
    legacyCounterWrites,
  };
}

describe('US-23.5 a copy-bound loan with no legacy book is returned through its copy (BP-LIBRARY-LOAN-DUAL-READ-001)', () => {
  const scope = { tenantWide: false, organizationIds: [SCHOOL] };

  it('US-23.5 returning the loan appends one returned custody event, closes the loan and writes no legacy counter', async () => {
    const db = fakeReturnDb();

    const result = await returnLibraryBook(
      db.prisma as unknown as PrismaService,
      LOAN,
      TENANT,
      scope,
      ACTOR,
    );

    expect(result).toEqual(
      expect.objectContaining({ id: LOAN, conditionDisputed: false }),
    );
    expect(db.loan.returned_date).not.toBeNull();
    expect(db.copy).toEqual(expect.objectContaining({ custody_version: 3 }));
    expect(db.custody).toEqual([
      expect.objectContaining({ version: 3, event: 'returned', copy_id: COPY }),
    ]);
    expect(db.facts).toHaveLength(1);
    expect(db.legacyCounterWrites).toHaveLength(0);
  });

  it('US-23.5 a duplicate return replays the first result and appends no second custody event', async () => {
    const db = fakeReturnDb();
    const first = await returnLibraryBook(
      db.prisma as unknown as PrismaService,
      LOAN,
      TENANT,
      scope,
      ACTOR,
    );

    const replay = await returnLibraryBook(
      db.prisma as unknown as PrismaService,
      LOAN,
      TENANT,
      scope,
      ACTOR,
    );

    expect(replay.returned_date).toBe(first.returned_date);
    expect(db.custody).toHaveLength(1);
    expect(db.facts).toHaveLength(1);
  });
});
