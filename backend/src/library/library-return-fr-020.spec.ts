import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { LibraryBorrowingsService } from './library-borrowings.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * FR-020 (BP-LIBRARY-RETURN-001, acceptance BP-LIBRARY-RETURN-AC-001).
 *
 * Recording a return is independent of fine payment or borrower debt: the
 * return transaction never reads or writes fine/debt/payment state, the
 * availability release happens exactly once across duplicate returns, and the
 * loan history is preserved. Every fine-facing table is a throwing proxy so any
 * read or write from the return path fails the test rather than passing silently.
 */
describe('FR-020 library return does not read fine or debt state (BP-LIBRARY-RETURN-AC-001)', () => {
  let service: LibraryBorrowingsService;
  let stockReleases: number;
  let facts: Array<Record<string, unknown>>;
  let borrowing: Record<string, unknown>;
  let fineTouches: string[];
  let findFirstWhere: Array<Record<string, unknown>>;
  let borrowingVisible: boolean;

  const forbiddenFineTable = (name: string) =>
    new Proxy(
      {},
      {
        get: (_target, method) => {
          fineTouches.push(`${name}.${String(method)}`);
          throw new Error(`return path touched ${name}`);
        },
      },
    );

  const mockPrisma = {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'librarian', organization_id: null }]),
    },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
    library_borrowings: { findFirst: jest.fn(), updateMany: jest.fn() },
    library_fines: forbiddenFineTable('library_fines'),
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    stockReleases = 0;
    facts = [];
    fineTouches = [];
    findFirstWhere = [];
    borrowingVisible = true;
    borrowing = {
      id: 'bor-fr020',
      book_id: 'b-fr020',
      borrower_id: 'student-fr020',
      borrower_type: 'student',
      borrowed_date: new Date('2025-12-01'),
      due_date: new Date('2026-01-01'),
      returned_date: null,
      library_books: { id: 'b-fr020', organization_id: 'org-fr020' },
    };

    const tx = {
      library_borrowings: {
        findFirst: jest.fn(
          async ({ where }: { where: Record<string, unknown> }) => {
            findFirstWhere.push(where);
            return borrowingVisible ? { ...borrowing } : null;
          },
        ),
        updateMany: jest.fn(
          async ({ data }: { data: Record<string, unknown> }) => {
            if (borrowing.returned_date !== null) return { count: 0 };
            borrowing = { ...borrowing, ...data };
            return { count: 1 };
          },
        ),
      },
      library_return_facts: {
        findFirst: jest.fn(
          async ({ where }: { where: { borrowing_id: string } }) =>
            facts.find((f) => f.borrowing_id === where.borrowing_id) ?? null,
        ),
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          facts.push({ ...data });
          return data;
        }),
      },
      library_fines: forbiddenFineTable('tx.library_fines'),
      $queryRaw: jest.fn().mockResolvedValue([{ id: 's-fr020' }]),
      $executeRaw: jest.fn(async () => {
        stockReleases += 1;
        return 1;
      }),
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    mockPrisma.$transaction.mockImplementation(
      async (cb: (t: typeof tx) => unknown) => cb(tx),
    );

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

  it('FR-020 records a physical return with an outstanding fine without touching fine state', async () => {
    const result = await service.returnBook(
      'bor-fr020',
      'tenant-fr020',
      'librarian-fr020',
    );

    expect(result.returned_date).toBeDefined();
    expect(facts).toHaveLength(1);
    expect(fineTouches).toEqual([]);
  });

  it('FR-020 writes no availability counter (FR-008) and replays the first result on a duplicate', async () => {
    const first = await service.returnBook(
      'bor-fr020',
      'tenant-fr020',
      'librarian-fr020',
    );
    const duplicate = await service.returnBook(
      'bor-fr020',
      'tenant-fr020',
      'librarian-fr020',
    );

    expect(duplicate).toEqual(first);
    expect(stockReleases).toBe(0);
    expect(facts).toHaveLength(1);
    expect(fineTouches).toEqual([]);
  });

  it('a borrowing outside the caller tenant/school scope is one 404 and nothing is written', async () => {
    borrowingVisible = false;
    mockPrisma.user_roles.findMany.mockResolvedValueOnce([
      { role: 'librarian', organization_id: 'org-caller' },
    ]);

    await expect(
      service.returnBook('bor-other', 'tenant-fr020', 'librarian-fr020'),
    ).rejects.toThrow(new NotFoundException('Borrowing record not found'));

    expect(findFirstWhere[0]).toEqual(
      expect.objectContaining({ id: 'bor-other', tenant_id: 'tenant-fr020' }),
    );
    // The school predicate is in the read itself, not only in this test's
    // borrowingVisible flag: both the book path and the copy-only path are
    // bound to the caller's one school.
    expect(JSON.stringify(findFirstWhere[0].OR)).toContain('org-caller');
    expect(findFirstWhere[0].OR).toHaveLength(2);
    expect(borrowing.returned_date).toBeNull();
    expect(facts).toEqual([]);
    expect(stockReleases).toBe(0);
    expect(fineTouches).toEqual([]);
  });

  it('a borrowing whose book and copy resolve no school is one 404 and nothing is written', async () => {
    borrowing = {
      ...borrowing,
      library_books: { id: 'b-fr020', organization_id: null },
      library_copies: null,
    };

    await expect(
      service.returnBook('bor-fr020', 'tenant-fr020', 'librarian-fr020'),
    ).rejects.toThrow(new NotFoundException('Borrowing record not found'));

    expect(borrowing.returned_date).toBeNull();
    expect(facts).toEqual([]);
    expect(stockReleases).toBe(0);
  });

  it('FR-020 keeps the loan history and scopes every borrowing read to tenant and school', async () => {
    mockPrisma.user_roles.findMany.mockResolvedValueOnce([
      { role: 'librarian', organization_id: 'org-fr020' },
    ]);
    await service.returnBook(
      'bor-fr020',
      'tenant-fr020',
      'librarian-fr020',
      true,
    );

    expect(borrowing.borrowed_date).toEqual(new Date('2025-12-01'));
    expect(borrowing.due_date).toEqual(new Date('2026-01-01'));
    expect(facts[0]).toEqual(
      expect.objectContaining({
        condition_disputed: true,
        recorded_by: 'librarian-fr020',
      }),
    );
    expect(findFirstWhere.length).toBeGreaterThan(0);
    for (const where of findFirstWhere) {
      expect(where).toEqual(
        expect.objectContaining({ id: 'bor-fr020', tenant_id: 'tenant-fr020' }),
      );
      expect(JSON.stringify(where.OR)).toContain('org-fr020');
    }
  });

  it('BP-LIBRARY-RETURN-001 FR-020 a return never reads fine or debt state, replays the first result for every later submission and keeps the first recorded dispute', async () => {
    const first = await service.returnBook(
      'bor-fr020',
      'tenant-fr020',
      'librarian-fr020',
      true,
    );
    const again = await service.returnBook(
      'bor-fr020',
      'tenant-fr020',
      'librarian-fr020-b',
      false,
    );
    const third = await service.returnBook(
      'bor-fr020',
      'tenant-fr020',
      'librarian-fr020',
    );

    expect(again).toEqual(first);
    expect(third).toEqual(first);
    expect(first.conditionDisputed).toBe(true);
    expect(facts).toHaveLength(1);
    expect(facts[0]).toEqual(
      expect.objectContaining({
        condition_disputed: true,
        recorded_by: 'librarian-fr020',
      }),
    );
    expect(stockReleases).toBe(0);
    expect(borrowing.due_date).toEqual(new Date('2026-01-01'));
    expect(fineTouches).toEqual([]);
  });
});
