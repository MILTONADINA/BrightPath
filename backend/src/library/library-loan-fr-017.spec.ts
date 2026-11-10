import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { LibraryCopiesService } from './library-copies.service';
import { LibraryCopyLoansService } from './library-copy-loans.service';
import { CommitCopyLoanDto } from './dto/library-loan.dto';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * FR-017 (BP-LIBRARY-LOAN-001, acceptance BP-LIBRARY-LOAN-AC-001): a committed
 * loan binds one copy and one borrower at the copy's custody version; concurrent
 * checkout of one copy cannot loan it twice; a sibling-school borrower is refused;
 * a same-intent replay returns the same loan. FR-012 (BP-LIBRARY-COPY-REGISTER-001):
 * retiring a copy with an open copy-bound loan is refused and the loan is not closed.
 */
const TENANT = 'tenant-fr017';
const SCHOOL = 'org-fr017';
const OTHER_SCHOOL = 'org-fr017-other';
const ACTOR = 'user-fr017';
const COPY_INTENT = 'intent-fr017-loan-01';

type Row = Record<string, unknown> & { id: string };

function fakeDb() {
  const seq = { n: 0 };
  const nextId = (prefix: string) => `${prefix}-${++seq.n}`;
  const rows = {
    copies: [] as Row[],
    books: [] as Row[],
    loans: [] as Row[],
    custody: [] as Row[],
    reservations: [] as Row[],
    intents: [] as Row[],
    audits: [] as Row[],
    students: [] as Row[],
  };
  const matches = (row: Row, where: Record<string, unknown>) =>
    Object.entries(where).every(([key, value]) => {
      if (value === undefined) return true;
      if (value !== null && typeof value === 'object') {
        if ('in' in value) {
          return (value as { in: unknown[] }).in.includes(row[key]);
        }
        if ('gt' in value) {
          return (row[key] as number) > (value as { gt: number }).gt;
        }
      }
      return row[key] === value;
    });
  const apply = (row: Row, data: Record<string, unknown>) => {
    for (const [key, value] of Object.entries(data)) {
      if (value !== null && typeof value === 'object' && 'decrement' in value) {
        row[key] =
          (row[key] as number) - (value as { decrement: number }).decrement;
      } else {
        row[key] = value;
      }
    }
  };
  const delegate = (
    list: Row[],
    make?: (d: Record<string, unknown>) => Row,
  ) => ({
    findFirst: jest.fn(
      async ({ where }: { where: Record<string, unknown> }) =>
        list.find((row) => matches(row, where)) ?? null,
    ),
    count: jest.fn(
      async ({ where }: { where: Record<string, unknown> }) =>
        list.filter((row) => matches(row, where)).length,
    ),
    create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
      if (!make) throw new Error('create not supported');
      const row = make(data);
      list.push(row);
      return row;
    }),
    updateMany: jest.fn(
      async ({
        where,
        data,
      }: {
        where: Record<string, unknown>;
        data: Record<string, unknown>;
      }) => {
        const hit = list.filter((row) => matches(row, where));
        hit.forEach((row) => apply(row, data));
        return { count: hit.length };
      },
    ),
  });
  const tx = {
    library_copies: delegate(rows.copies),
    library_books: delegate(rows.books),
    library_borrowings: {
      ...delegate(rows.loans, (d) => {
        // The partial unique index: one open loan per copy.
        const open = rows.loans.find(
          (loan) =>
            d.copy_id !== null &&
            loan.copy_id === d.copy_id &&
            loan.returned_date === null,
        );
        if (open) {
          throw new Prisma.PrismaClientKnownRequestError('unique', {
            code: 'P2002',
            clientVersion: '7.10.0',
          });
        }
        return { id: nextId('loan'), returned_date: null, ...d };
      }),
    },
    library_reservations: delegate(rows.reservations),
    library_copy_custody: delegate(rows.custody, (d) => ({
      id: nextId('custody'),
      ...d,
    })),
    library_intents: {
      ...delegate(rows.intents),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        if (
          rows.intents.some(
            (row) =>
              row.tenant_id === data.tenant_id &&
              row.intent_id === data.intent_id,
          )
        ) {
          throw new Prisma.PrismaClientKnownRequestError('unique', {
            code: 'P2002',
            clientVersion: '7.10.0',
          });
        }
        const row: Row = { id: nextId('intent'), ...data };
        rows.intents.push(row);
        return row;
      }),
    },
    students: delegate(rows.students),
    staff: delegate([]),
    audit_logs: {
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        rows.audits.push(data);
        return data;
      }),
    },
    $queryRaw: jest.fn(async () => [
      { id: '11111111-1111-4111-8111-111111111111' },
    ]),
  };
  const prisma = {
    user_roles: {
      findMany: jest.fn(async () => [
        { role: 'librarian', organization_id: SCHOOL },
      ]),
    },
    tenants: { findUnique: jest.fn(async () => ({ timezone: 'UTC' })) },
    $transaction: jest.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)),
  };
  return { prisma, tx, rows };
}

function seed(db: ReturnType<typeof fakeDb>) {
  db.rows.copies.push({
    id: 'copy-fr017',
    tenant_id: TENANT,
    organization_id: SCHOOL,
    title_id: 'title-fr017',
    condition: 'good',
    status: 'available',
    custody_version: 1,
  });
  db.rows.books.push({
    id: 'book-fr017',
    tenant_id: TENANT,
    organization_id: SCHOOL,
    title_id: 'title-fr017',
    is_active: true,
    available_copies: 2,
  });
  db.rows.students.push(
    {
      id: '11111111-1111-4111-8111-111111111111',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      deleted_at: null,
    },
    {
      id: '33333333-3333-4333-8333-333333333333',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      deleted_at: null,
    },
    {
      id: '99999999-9999-4999-8999-999999999999',
      tenant_id: TENANT,
      organization_id: OTHER_SCHOOL,
      deleted_at: null,
    },
  );
}

const loanBody = (overrides: Partial<CommitCopyLoanDto> = {}) =>
  plainToInstance(CommitCopyLoanDto, {
    copy_id: 'copy-fr017',
    borrower_id: '11111111-1111-4111-8111-111111111111',
    borrower_type: 'student',
    due_date: '2026-12-01',
    expected_version: 1,
    intent_id: '22222222-2222-4222-8222-222222222222',
    ...overrides,
  });

describe('FR-017 a loan binds one copy at its custody version (BP-LIBRARY-LOAN-AC-001)', () => {
  let db: ReturnType<typeof fakeDb>;
  let loans: LibraryCopyLoansService;
  let copies: LibraryCopiesService;

  beforeEach(() => {
    db = fakeDb();
    seed(db);
    const prisma = db.prisma as unknown as PrismaService;
    loans = new LibraryCopyLoansService(prisma);
    copies = new LibraryCopiesService(prisma);
  });

  const commit = (dto: CommitCopyLoanDto) =>
    loans.commitCopyLoan(dto, TENANT, ACTOR);

  it('FR-017 a committed loan carries the copy id, moves the custody version and writes a loaned event and audit', async () => {
    const loan = await commit(loanBody());

    expect(loan).toEqual(expect.objectContaining({ copy_id: 'copy-fr017' }));
    expect(db.rows.copies[0]).toEqual(
      expect.objectContaining({ custody_version: 2, status: 'available' }),
    );
    expect(db.rows.custody).toEqual([
      expect.objectContaining({ version: 2, event: 'loaned' }),
    ]);
    // US-23.5: a copy-bound loan writes no legacy availability counter.
    expect(db.rows.books[0]).toEqual(
      expect.objectContaining({ available_copies: 2 }),
    );
    expect(db.rows.audits).toEqual([
      expect.objectContaining({
        resource_type: 'LibraryBorrowing',
        action: 'CREATE',
      }),
    ]);
  });

  it('FR-017 concurrent checkout of one copy: a loser that read the old version is refused and only one loan stays open', async () => {
    await commit(loanBody());

    await expect(
      commit(
        loanBody({
          borrower_id: '33333333-3333-4333-8333-333333333333',
          expected_version: 1,
          intent_id: '44444444-4444-4444-8444-444444444444',
        }),
      ),
    ).rejects.toThrow(ConflictException);
    expect(
      db.rows.loans.filter((l) => l.copy_id === 'copy-fr017'),
    ).toHaveLength(1);
    expect(db.rows.copies[0]).toEqual(
      expect.objectContaining({ custody_version: 2 }),
    );
  });

  it('FR-017 a race that passes the version read is still one loan: the open-loan index refuses the second as 409', async () => {
    await commit(loanBody());
    // Simulate the loser of a race whose version read was stale in the database:
    // the copy row still reads version 2 with no open-loan awareness.
    db.rows.copies[0].custody_version = 2;

    await expect(
      commit(
        loanBody({
          borrower_id: '33333333-3333-4333-8333-333333333333',
          expected_version: 2,
          intent_id: '55555555-5555-4555-8555-555555555555',
        }),
      ),
    ).rejects.toThrow('Copy is already on loan; reload and retry');
    expect(db.rows.loans.filter((l) => l.returned_date === null)).toHaveLength(
      1,
    );
  });

  it('FR-017 a borrower of a sibling school is refused before any copy is claimed', async () => {
    await expect(
      commit(loanBody({ borrower_id: '99999999-9999-4999-8999-999999999999' })),
    ).rejects.toThrow(NotFoundException);
    expect(db.rows.copies[0]).toEqual(
      expect.objectContaining({ custody_version: 1 }),
    );
    expect(db.rows.loans).toHaveLength(0);
    expect(db.rows.books[0]).toEqual(
      expect.objectContaining({ available_copies: 2 }),
    );
  });

  it('FR-017 a same-intent replay returns the same loan id and creates the loan once', async () => {
    const first = await commit(loanBody());
    const replay = await commit(loanBody());

    expect(replay.id).toBe(first.id);
    expect(db.rows.loans).toHaveLength(1);
    expect(db.rows.custody).toHaveLength(1);
  });

  it('US-23.5 a copy whose title has no legacy book row is loaned by copy, with no book id on the loan (dual-read)', async () => {
    db.rows.books.length = 0;

    const loan = await commit(loanBody());

    expect(loan).toEqual(
      expect.objectContaining({ copy_id: 'copy-fr017', book_id: null }),
    );
    expect(db.rows.copies[0]).toEqual(
      expect.objectContaining({ custody_version: 2, status: 'available' }),
    );
    expect(db.rows.custody).toEqual([
      expect.objectContaining({ version: 2, event: 'loaned' }),
    ]);
  });

  it('FR-017 the loan DTO requires a copy, a borrower, a calendar due date, a version and an intent', () => {
    const errors = validateSync(
      plainToInstance(CommitCopyLoanDto, {
        borrower_type: 'alien',
        due_date: 'soon',
      }),
      { whitelist: true, forbidNonWhitelisted: true },
    );
    expect(errors.map((e) => e.property).sort()).toEqual(
      [
        'borrower_id',
        'borrower_type',
        'copy_id',
        'due_date',
        'expected_version',
        'intent_id',
      ].sort(),
    );
  });

  it('FR-012 retiring a copy with an open copy-bound loan is refused and the loan stays open', async () => {
    const loan = await commit(loanBody());

    await expect(
      copies.retireCopy(
        'copy-fr017',
        2,
        TENANT,
        ACTOR,
        'intent-fr012-retire-open',
      ),
    ).rejects.toThrow('Copy has an open loan and cannot be retired');
    expect(loan.returned_date).toBeNull();
    expect(db.rows.copies[0]).toEqual(
      expect.objectContaining({ status: 'available', custody_version: 2 }),
    );
    expect(db.rows.custody.some((c) => c.event === 'retired')).toBe(false);
  });

  it('FR-012 after the loan is returned, retirement at the current version succeeds and appends a retired event', async () => {
    const loan = await commit(loanBody());
    loan.returned_date = new Date('2026-11-20');

    const retired = await copies.retireCopy(
      'copy-fr017',
      2,
      TENANT,
      ACTOR,
      'intent-fr012-retire-closed',
    );

    expect(retired).toEqual(
      expect.objectContaining({ status: 'retired', custody_version: 3 }),
    );
    expect(db.rows.custody.map((c) => c.event)).toEqual(['loaned', 'retired']);
    expect(db.rows.loans).toHaveLength(1);
  });

  const FUTURE = () => new Date(Date.now() + 86_400_000 * 7);
  const seatReservation = (overrides: Record<string, unknown>) =>
    db.rows.reservations.push({
      id: 'res-fr017',
      tenant_id: TENANT,
      book_id: 'book-fr017',
      student_id: '11111111-1111-4111-8111-111111111111',
      staff_id: null,
      status: 'active',
      expiry_date: FUTURE(),
      fulfilled_date: null,
      ...overrides,
    });

  it('FR-017 a loan naming a live reservation held by the same borrower is committed and closes the reservation as fulfilled', async () => {
    seatReservation({});

    const loan = await commit(loanBody({ reservation_id: 'res-fr017' }));

    expect(loan).toEqual(expect.objectContaining({ copy_id: 'copy-fr017' }));
    expect(db.rows.reservations[0]).toEqual(
      expect.objectContaining({ status: 'fulfilled' }),
    );
    expect(db.rows.copies[0]).toEqual(
      expect.objectContaining({ custody_version: 2 }),
    );
  });

  it('FR-017 a loan naming an expired reservation is refused as stale (410) before any copy is claimed', async () => {
    seatReservation({ expiry_date: new Date(Date.now() - 1000) });

    await expect(
      commit(loanBody({ reservation_id: 'res-fr017' })),
    ).rejects.toMatchObject({
      status: 410,
      response: expect.objectContaining({
        code: ErrorCode.LIBRARY_RESERVATION_STALE,
      }),
    });
    expect(db.rows.copies[0]).toEqual(
      expect.objectContaining({ custody_version: 1 }),
    );
    expect(db.rows.loans).toHaveLength(0);
    expect(db.rows.reservations[0]).toEqual(
      expect.objectContaining({ status: 'active' }),
    );
  });

  it('FR-017 a loan naming a reservation held by another borrower is refused with 409 and no claim', async () => {
    seatReservation({
      student_id: '33333333-3333-4333-8333-333333333333',
    });

    await expect(
      commit(loanBody({ reservation_id: 'res-fr017' })),
    ).rejects.toThrow(ConflictException);
    expect(db.rows.copies[0]).toEqual(
      expect.objectContaining({ custody_version: 1 }),
    );
    expect(db.rows.loans).toHaveLength(0);
  });

  it('FR-017 a loan naming a licence allocation is refused LICENCE_MISMATCH and never consumes a seat or claims the copy', async () => {
    // A licence allocation is school-bound by organization_id (reservations CHECK).
    seatReservation({
      book_id: null,
      licence_id: 'licence-fr017',
      organization_id: SCHOOL,
    });

    const refused = commit(loanBody({ reservation_id: 'res-fr017' }));
    await expect(refused).rejects.toBeInstanceOf(DomainException);
    await expect(refused).rejects.toMatchObject({
      status: 409,
      response: expect.objectContaining({ code: ErrorCode.LICENCE_MISMATCH }),
    });
    expect(db.rows.copies[0]).toEqual(
      expect.objectContaining({ custody_version: 1 }),
    );
    expect(db.rows.reservations[0]).toEqual(
      expect.objectContaining({ status: 'active' }),
    );
    expect(db.rows.loans).toHaveLength(0);
  });

  it('FR-017 a loan naming a title reservation for another title is refused LICENCE_MISMATCH with no claim', async () => {
    db.rows.books.push({
      id: 'book-other-title',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      title_id: 'title-other',
      is_active: true,
      available_copies: 0,
    });
    seatReservation({ book_id: 'book-other-title' });

    const refused = commit(loanBody({ reservation_id: 'res-fr017' }));
    await expect(refused).rejects.toMatchObject({
      status: 409,
      response: expect.objectContaining({ code: ErrorCode.LICENCE_MISMATCH }),
    });
    expect(db.rows.copies[0]).toEqual(
      expect.objectContaining({ custody_version: 1 }),
    );
    expect(db.rows.reservations[0]).toEqual(
      expect.objectContaining({ status: 'active' }),
    );
  });

  it('FR-017 a loan naming a copy reservation of this copy is committed and closes it as fulfilled (dual-read claim by copy)', async () => {
    db.rows.books.length = 0;
    seatReservation({
      book_id: null,
      copy_id: 'copy-fr017',
      organization_id: SCHOOL,
    });

    const loan = await commit(loanBody({ reservation_id: 'res-fr017' }));

    expect(loan).toEqual(expect.objectContaining({ copy_id: 'copy-fr017' }));
    expect(db.rows.reservations[0]).toEqual(
      expect.objectContaining({ status: 'fulfilled' }),
    );
  });
});
