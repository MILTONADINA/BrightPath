import { Test, TestingModule } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { LibraryBorrowingsService } from './library-borrowings.service';
import { PrismaService } from '../prisma/prisma.service';
import { ReturnBookDto } from './dto/library-return.dto';

/**
 * US-23.6 / BP-LIBRARY-RETURN-001 (FR-020, AC: an outstanding fine cannot
 * block recording a physical return; a duplicate return releases availability
 * once, preserves the loan history and exposes disputed condition separately).
 *
 * The transaction is a small stateful fake: the borrowing row, the return fact
 * table and the stock counter persist across calls so replay is observable.
 */
describe('US-23.6 library return independent of fines (BP-LIBRARY-RETURN-AC-001)', () => {
  let service: LibraryBorrowingsService;
  let state: {
    borrowing: Record<string, unknown>;
    facts: Array<Record<string, unknown>>;
    stockReleases: number;
  };
  let tx: Record<string, unknown>;

  const mockPrisma = {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'librarian', organization_id: null }]),
    },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
    library_fines: { create: jest.fn() },
    library_borrowings: { findFirst: jest.fn(), updateMany: jest.fn() },
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    state = {
      borrowing: {
        id: 'bor-1',
        book_id: 'b-1',
        borrower_id: 'student-1',
        borrower_type: 'student',
        borrowed_date: new Date('2025-12-01'),
        due_date: new Date('2026-01-01'),
        returned_date: null,
        fine_amount: null,
        library_books: { id: 'b-1', organization_id: 'org-1' },
      },
      facts: [],
      stockReleases: 0,
    };
    tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: 's-1' }]),
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
      library_borrowings: {
        findFirst: jest.fn(async () => ({ ...state.borrowing })),
        updateMany: jest.fn(
          async ({ data }: { data: Record<string, unknown> }) => {
            // compare-and-set: only an un-returned row transitions
            if (state.borrowing.returned_date !== null) return { count: 0 };
            state.borrowing = { ...state.borrowing, ...data };
            return { count: 1 };
          },
        ),
      },
      library_return_facts: {
        findFirst: jest.fn(
          async ({ where }: { where: { borrowing_id: string } }) =>
            state.facts.find((f) => f.borrowing_id === where.borrowing_id) ??
            null,
        ),
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          if (state.facts.some((f) => f.borrowing_id === data.borrowing_id)) {
            throw new Error('unique violation');
          }
          state.facts.push({ ...data });
          return data;
        }),
      },
      $executeRaw: jest.fn(async () => {
        state.stockReleases += 1;
        return 1;
      }),
      library_fines: { create: jest.fn() },
    };
    mockPrisma.$transaction.mockImplementation(async (cb: any) => cb(tx));

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LibraryBorrowingsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(LibraryBorrowingsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('records a return for a borrower with an outstanding overdue fine and creates no fine row', async () => {
    const result = await service.returnBook('bor-1', 'tenant-1', 'librarian-1');

    expect(result.returned_date).toBeDefined();
    expect(result).not.toHaveProperty('fineAmount');
    expect(result).not.toHaveProperty('fine_amount');
    expect(state.facts).toHaveLength(1);
    expect(tx.library_fines).toBeDefined();
    expect(
      (tx.library_fines as { create: jest.Mock }).create,
    ).not.toHaveBeenCalled();
    expect(mockPrisma.library_fines.create).not.toHaveBeenCalled();
    // The fine is not written onto the borrowing row either.
    const casData = (
      (tx.library_borrowings as { updateMany: jest.Mock }).updateMany.mock
        .calls[0][0] as { data: Record<string, unknown> }
    ).data;
    expect(casData).not.toHaveProperty('fine_amount');
  });

  it('replays the first return on a duplicate and writes no availability counter (FR-008)', async () => {
    const first = await service.returnBook(
      'bor-1',
      'tenant-1',
      'librarian-1',
      true,
    );
    const duplicate = await service.returnBook(
      'bor-1',
      'tenant-1',
      'librarian-1',
      false,
    );

    // The duplicate gets the first result, not a 400 and not a second release.
    expect(duplicate).toEqual(first);
    expect(state.stockReleases).toBe(0);
    expect(state.facts).toHaveLength(1);
  });

  it('keeps the loan history and records disputed condition as its own fact', async () => {
    const result = await service.returnBook(
      'bor-1',
      'tenant-1',
      'librarian-1',
      true,
    );

    // The loan history survives: borrowed and due dates are untouched.
    expect(state.borrowing.borrowed_date).toEqual(new Date('2025-12-01'));
    expect(state.borrowing.due_date).toEqual(new Date('2026-01-01'));
    expect(result.conditionDisputed).toBe(true);
    expect(state.facts[0]).toEqual(
      expect.objectContaining({
        borrowing_id: 'bor-1',
        condition_disputed: true,
        recorded_by: 'librarian-1',
      }),
    );
  });

  it('refuses a return whose condition flag is not a boolean (validated DTO)', () => {
    const errors = validateSync(
      plainToInstance(ReturnBookDto, { conditionDisputed: 'yes' }),
      { whitelist: true, forbidNonWhitelisted: true },
    );
    expect(errors.map((e) => e.property)).toEqual(['conditionDisputed']);
    expect(
      validateSync(plainToInstance(ReturnBookDto, {}), {
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    ).toHaveLength(0);
  });

  it('BP-LIBRARY-RETURN-001 US-23.6 a borrower with an unpaid fine returns the copy, submitting the same return twice keeps one return and the dispute stays a separate fact', async () => {
    const first = await service.returnBook(
      'bor-1',
      'tenant-1',
      'librarian-1',
      true,
    );
    const second = await service.returnBook(
      'bor-1',
      'tenant-1',
      'librarian-2',
      false,
    );

    expect(first.returned_date).toBeDefined();
    expect(second).toEqual(first);
    expect(second.conditionDisputed).toBe(true);
    // One closing transition, one fact, and the second actor changed nothing.
    expect(
      (tx.library_borrowings as { updateMany: jest.Mock }).updateMany,
    ).toHaveBeenCalledTimes(1);
    expect(state.facts).toEqual([
      expect.objectContaining({
        condition_disputed: true,
        recorded_by: 'librarian-1',
      }),
    ]);
    expect(state.borrowing.fine_amount).toBeNull();
    expect(mockPrisma.library_fines.create).not.toHaveBeenCalled();
    expect(
      (tx.library_fines as { create: jest.Mock }).create,
    ).not.toHaveBeenCalled();
  });
});
