import { BadRequestException, NotFoundException } from '@nestjs/common';
import { assertBorrowerInBookOrganization } from './library-organization-scope.helper';
import {
  allocateLibraryBookCopy,
  BorrowerClient,
  lockLiveLibraryBorrower,
  normalizeBookStockOnCreate,
} from './library.helpers';
import { double } from '../../test/support/test-double';

describe('library.helpers — new-book stock normalization', () => {
  const base = {
    tenant_id: 'tenant-1',
    organization_id: 'org-1',
    title: 'Things Fall Apart',
    category: 'fiction',
  };

  it('makes every newly catalogued copy available when availability is omitted', () => {
    expect(normalizeBookStockOnCreate({ ...base, total_copies: 12 })).toEqual(
      expect.objectContaining({ total_copies: 12, available_copies: 12 }),
    );
  });

  it('caps client-supplied phantom availability at the real copy total', () => {
    expect(
      normalizeBookStockOnCreate({
        ...base,
        total_copies: 2,
        available_copies: 9,
      }),
    ).toEqual(
      expect.objectContaining({ total_copies: 2, available_copies: 2 }),
    );
  });
});

describe('library.helpers — borrower guard is tenant and school scoped (R9-05)', () => {
  function makeClient(): {
    client: BorrowerClient;
    studentsFindFirst: jest.Mock;
    staffFindFirst: jest.Mock;
  } {
    const studentsFindFirst = jest.fn();
    const staffFindFirst = jest.fn();
    const client = double<BorrowerClient>({
      students: { findFirst: studentsFindFirst },
      staff: { findFirst: staffFindFirst },
    });
    return { client, studentsFindFirst, staffFindFirst };
  }

  it('resolves a student borrower against the students table, tenant- and school-scoped', async () => {
    const { client, studentsFindFirst, staffFindFirst } = makeClient();
    studentsFindFirst.mockResolvedValue({ id: 's-1' });

    await expect(
      assertBorrowerInBookOrganization(
        client,
        's-1',
        'tenant-1',
        'student',
        'org-1',
      ),
    ).resolves.toBeUndefined();

    expect(studentsFindFirst).toHaveBeenCalledWith({
      where: {
        id: 's-1',
        tenant_id: 'tenant-1',
        organization_id: 'org-1',
        deleted_at: null,
      },
      select: { id: true },
    });
    expect(staffFindFirst).not.toHaveBeenCalled();
  });

  it('resolves a staff borrower against the staff table, tenant- and school-scoped', async () => {
    const { client, studentsFindFirst, staffFindFirst } = makeClient();
    staffFindFirst.mockResolvedValue({ id: 'st-1' });

    await expect(
      assertBorrowerInBookOrganization(
        client,
        'st-1',
        'tenant-1',
        'staff',
        'org-1',
      ),
    ).resolves.toBeUndefined();

    expect(staffFindFirst).toHaveBeenCalledWith({
      where: {
        id: 'st-1',
        tenant_id: 'tenant-1',
        organization_id: 'org-1',
        deleted_at: null,
      },
      select: { id: true },
    });
    expect(studentsFindFirst).not.toHaveBeenCalled();
  });

  it('throws NotFoundException when the student borrower is foreign/missing', async () => {
    const { client, studentsFindFirst } = makeClient();
    studentsFindFirst.mockResolvedValue(null);

    await expect(
      assertBorrowerInBookOrganization(
        client,
        'foreign',
        'tenant-1',
        'student',
        'org-1',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('throws NotFoundException when the staff borrower is foreign/missing', async () => {
    const { client, staffFindFirst } = makeClient();
    staffFindFirst.mockResolvedValue(null);

    await expect(
      assertBorrowerInBookOrganization(
        client,
        'foreign',
        'tenant-1',
        'staff',
        'org-1',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('library.helpers — race-safe copy allocation', () => {
  it('locks stock through the decrement before checking for an open duplicate', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const findFirst = jest.fn().mockResolvedValue(null);
    const client = double<Parameters<typeof allocateLibraryBookCopy>[0]>({
      library_books: { updateMany },
      library_borrowings: { findFirst },
    });

    await allocateLibraryBookCopy(
      client,
      'book-1',
      'student-1',
      'tenant-1',
      'org-1',
    );

    expect(updateMany).toHaveBeenCalledWith({
      where: {
        id: 'book-1',
        tenant_id: 'tenant-1',
        organization_id: 'org-1',
        is_active: true,
        available_copies: { gt: 0 },
      },
      data: { available_copies: { decrement: 1 } },
    });
    expect(updateMany.mock.invocationCallOrder[0]).toBeLessThan(
      findFirst.mock.invocationCallOrder[0],
    );
  });

  it('rejects the second open loan after acquiring the title lock', async () => {
    const client = double<Parameters<typeof allocateLibraryBookCopy>[0]>({
      library_books: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      library_borrowings: {
        findFirst: jest.fn().mockResolvedValue({ id: 'loan-1' }),
      },
    });

    await expect(
      allocateLibraryBookCopy(
        client,
        'book-1',
        'student-1',
        'tenant-1',
        'org-1',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('library.helpers — live borrower row lock', () => {
  it('locks the correct polymorphic borrower table', async () => {
    const queryRaw = jest.fn((query) =>
      query.strings.join('').includes('public.staff')
        ? Promise.resolve([{ id: 'staff-1' }])
        : Promise.resolve([]),
    );
    const client = double<Parameters<typeof lockLiveLibraryBorrower>[0]>({
      $queryRaw: queryRaw,
    });

    await expect(
      lockLiveLibraryBorrower(client, 'staff-1', 'tenant-1', 'staff', 'org-1'),
    ).resolves.toBeUndefined();
    await expect(
      lockLiveLibraryBorrower(
        client,
        'student-1',
        'tenant-1',
        'student',
        'org-1',
      ),
    ).rejects.toThrow('Borrower not found');

    expect(queryRaw.mock.calls[0][0].strings.join('')).toContain(
      'FROM public.staff',
    );
    expect(queryRaw.mock.calls[1][0].strings.join('')).toContain(
      'FROM public.students',
    );
    expect(queryRaw.mock.calls[0][0].strings.join('')).toContain('FOR UPDATE');
  });
});
