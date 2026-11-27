import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException } from '@nestjs/common';
import { LibraryBorrowingsService } from './library-borrowings.service';
import { PrismaService } from '../prisma/prisma.service';

const TENANT = 'tenant-us235';
const SCHOOL = 'org-us235';
const COPY = 'copy-us235';
const ACTOR = 'librarian-us235';

/**
 * US-23.5 / BP-LIBRARY-LOAN-001 (FR-008 custody): returning a copy-bound loan
 * appends one `returned` custody event and advances the copy's custody version by
 * compare-and-set in the return transaction; it releases no legacy counter unit,
 * because the copy-bound loan wrote none. A duplicate return replays the first
 * result and appends no second event. A copy whose custody version moved under the
 * return is refused with 409.
 */
describe('US-23.5 copy-bound return appends a returned custody event (BP-LIBRARY-LOAN-001)', () => {
  let service: LibraryBorrowingsService;
  let borrowing: Record<string, unknown>;
  let copy: Record<string, unknown>;
  let facts: Array<Record<string, unknown>>;
  let custody: Array<Record<string, unknown>>;
  let counterWrites: number;
  let copyClaimMoved: boolean;

  const mockPrisma = {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'librarian', organization_id: null }]),
    },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    borrowing = {
      id: 'bor-us235',
      book_id: 'book-us235',
      copy_id: COPY,
      borrower_id: 'student-us235',
      borrower_type: 'student',
      borrowed_date: new Date('2026-11-01'),
      due_date: new Date('2026-12-01'),
      returned_date: null,
      library_books: { id: 'book-us235', organization_id: SCHOOL },
    };
    copy = {
      id: COPY,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      condition: 'good',
      status: 'available',
      custody_version: 2,
    };
    facts = [];
    custody = [];
    counterWrites = 0;
    copyClaimMoved = false;

    const tx = {
      library_borrowings: {
        findFirst: jest.fn(async () => ({ ...borrowing })),
        updateMany: jest.fn(
          async ({ data }: { data: Record<string, unknown> }) => {
            if (borrowing.returned_date !== null) return { count: 0 };
            borrowing = { ...borrowing, ...data };
            return { count: 1 };
          },
        ),
      },
      library_copies: {
        findFirst: jest.fn(async () => ({ ...copy })),
        updateMany: jest.fn(
          async ({
            where,
            data,
          }: {
            where: Record<string, unknown>;
            data: Record<string, unknown>;
          }) => {
            if (
              copyClaimMoved ||
              copy.custody_version !== where.custody_version
            ) {
              return { count: 0 };
            }
            copy = { ...copy, ...data };
            return { count: 1 };
          },
        ),
      },
      library_copy_custody: {
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          custody.push({ ...data });
          return data;
        }),
      },
      library_return_facts: {
        findFirst: jest.fn(async () => facts[0] ?? null),
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          facts.push({ ...data });
          return data;
        }),
      },
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'staff-us235' }]),
      $executeRaw: jest.fn(async () => {
        counterWrites += 1;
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

  it('US-23.5 returning a copy-bound loan appends one returned event at the next custody version and writes no counter', async () => {
    await service.returnBook('bor-us235', TENANT, ACTOR);

    expect(copy).toEqual(expect.objectContaining({ custody_version: 3 }));
    expect(custody).toEqual([
      expect.objectContaining({
        copy_id: COPY,
        version: 3,
        event: 'returned',
        condition: 'good',
        recorded_by: ACTOR,
      }),
    ]);
    expect(counterWrites).toBe(0);
    expect(facts).toHaveLength(1);
  });

  it('US-23.5 a duplicate return replays the first result and appends no second custody event', async () => {
    await service.returnBook('bor-us235', TENANT, ACTOR);
    await service.returnBook('bor-us235', TENANT, ACTOR);

    expect(custody).toHaveLength(1);
    expect(copy).toEqual(expect.objectContaining({ custody_version: 3 }));
    expect(facts).toHaveLength(1);
  });

  it('US-23.5 a copy whose custody moved under the return is refused with 409 and gets no returned event', async () => {
    // A concurrent custody transition moved the copy between the read and the claim.
    copy = { ...copy, custody_version: 5 };
    copyClaimMoved = true;

    await expect(
      service.returnBook('bor-us235', TENANT, ACTOR),
    ).rejects.toThrow(ConflictException);
    expect(custody).toHaveLength(0);
    expect(counterWrites).toBe(0);
  });
});
