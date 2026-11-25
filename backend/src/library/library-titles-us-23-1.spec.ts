import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { LibraryTitlesService } from './library-titles.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateLibraryTitleDto,
  UpdateLibraryTitleDto,
} from './dto/library-title.dto';

/**
 * US-23.1 / BP-LIBRARY-CATALOGUE-001 (FR-011, acceptance BP-LIBRARY-CATALOGUE-AC-001):
 * changing bibliographic metadata creates no available physical copy or licence
 * and preserves references from existing loans and reservations. Copy, loan,
 * reservation, fine and return tables are throwing proxies, so any touch from a
 * title operation fails the test instead of passing silently.
 */
const intentTable = () => ({
  findFirst: jest.fn(async () => null),
  create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => data),
});

describe('US-23.1 title records are independent of copies, licences and loans (BP-LIBRARY-CATALOGUE-AC-001)', () => {
  let service: LibraryTitlesService;
  let titleRow: Record<string, unknown>;
  let auditWrites: Array<Record<string, unknown>>;
  let touched: string[];
  let titleExists: boolean;
  let txTitleFindFirst: jest.Mock;
  let txTitleUpdateMany: jest.Mock;

  const untouchable = (name: string) =>
    new Proxy(
      {},
      {
        get: (_target, method) => {
          touched.push(`${name}.${String(method)}`);
          throw new Error(`title operation touched ${name}`);
        },
      },
    );

  const mockPrisma = {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'librarian', organization_id: 'org-s1' }]),
    },
    library_titles: {
      create: jest.fn(),
      findFirst: jest.fn(),
      updateMany: jest.fn(),
    },
    library_books: untouchable('library_books'),
    library_borrowings: untouchable('library_borrowings'),
    library_reservations: untouchable('library_reservations'),
    library_fines: untouchable('library_fines'),
    library_return_facts: untouchable('library_return_facts'),
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    auditWrites = [];
    touched = [];
    titleExists = true;
    titleRow = {
      id: 'title-us231',
      tenant_id: 'tenant-us231',
      organization_id: 'org-s1',
      title: 'Atlas of Rivers',
      category: 'reference',
      language: 'en',
      is_active: true,
    };

    const tx = {
      library_intents: intentTable(),
      library_titles: {
        create: jest.fn(
          async ({ data }: { data: Record<string, unknown> }) => ({
            id: 'title-new',
            ...data,
          }),
        ),
        findFirst: jest.fn(async () => (titleExists ? { ...titleRow } : null)),
        updateMany: jest.fn(
          async ({ data }: { data: Record<string, unknown> }) => {
            titleRow = { ...titleRow, ...data };
            return { count: 1 };
          },
        ),
      },
      library_books: untouchable('tx.library_books'),
      library_borrowings: untouchable('tx.library_borrowings'),
      library_reservations: untouchable('tx.library_reservations'),
      audit_logs: {
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          auditWrites.push(data);
          return data;
        }),
      },
    };
    txTitleFindFirst = tx.library_titles.findFirst;
    txTitleUpdateMany = tx.library_titles.updateMany;
    mockPrisma.$transaction.mockImplementation(
      async (cb: (t: typeof tx) => unknown) => cb(tx),
    );

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LibraryTitlesService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(LibraryTitlesService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('US-23.1 revising bibliographic metadata writes only the title and its audit, creating no copy or licence', async () => {
    const updated = await service.updateTitle(
      'title-us231',
      'tenant-us231',
      'librarian-us231',
      {
        intent_id: 'intent-us231-update-01',
        title: 'Atlas of Rivers, Second Edition',
        edition: '2',
      },
    );

    expect(updated).toEqual(
      expect.objectContaining({
        id: 'title-us231',
        title: 'Atlas of Rivers, Second Edition',
        edition: '2',
      }),
    );
    expect(touched).toEqual([]);
    expect(auditWrites).toEqual([
      expect.objectContaining({
        resource_type: 'LibraryTitle',
        resource_id: 'title-us231',
        action: 'UPDATE',
      }),
    ]);
  });

  it('US-23.1 keeps the title id stable so existing loan and reservation references still resolve to it', async () => {
    await service.updateTitle(
      'title-us231',
      'tenant-us231',
      'librarian-us231',
      {
        intent_id: 'intent-us231-update-01',
        publisher: 'River Press',
      },
    );

    const where = (
      txTitleFindFirst.mock.calls[0] as unknown as [
        { where: Record<string, unknown> },
      ]
    )[0].where;
    expect(where).toEqual(
      expect.objectContaining({ id: 'title-us231', tenant_id: 'tenant-us231' }),
    );
    expect(where).toHaveProperty('organization_id');
    expect(titleRow.id).toBe('title-us231');
    expect(touched).toEqual([]);
  });

  it('US-23.1 creating a title creates no copy row and writes its create audit', async () => {
    const created = await service.createTitle(
      {
        intent_id: 'intent-us231-create-01',
        title: 'Biology for Lower Secondary',
        category: 'textbook',
        organization_id: 'org-s1',
      } as CreateLibraryTitleDto & { organization_id: string },
      'tenant-us231',
      'librarian-us231',
    );

    expect(created).toEqual(
      expect.objectContaining({ tenant_id: 'tenant-us231', language: 'en' }),
    );
    expect(touched).toEqual([]);
    expect(auditWrites).toEqual([
      expect.objectContaining({
        resource_type: 'LibraryTitle',
        action: 'CREATE',
      }),
    ]);
  });

  it('US-23.1 refuses to revise a title outside the actor school with no write', async () => {
    titleExists = false;

    await expect(
      service.updateTitle('title-other', 'tenant-us231', 'librarian-us231', {
        intent_id: 'intent-us231-update-01',
        title: 'Not mine',
      }),
    ).rejects.toThrow(NotFoundException);
    expect(mockPrisma.$transaction).toHaveBeenCalled();
    expect(auditWrites).toEqual([]);
    expect(touched).toEqual([]);
  });

  it('BP-LIBRARY-CATALOGUE-001 US-23.1 a revision predicates tenant and school and patches bibliographic fields only', async () => {
    await service.updateTitle(
      'title-us231',
      'tenant-us231',
      'librarian-us231',
      {
        intent_id: 'intent-us231-update-02',
        title: 'Atlas of Rivers, Third Edition',
        publisher: 'River Press',
      },
    );

    expect(txTitleUpdateMany).toHaveBeenCalledTimes(1);
    const { where, data } = (
      txTitleUpdateMany.mock.calls[0] as unknown as [
        { where: Record<string, unknown>; data: Record<string, unknown> },
      ]
    )[0];
    expect(where).toEqual({
      id: 'title-us231',
      tenant_id: 'tenant-us231',
      organization_id: 'org-s1',
    });
    expect(Object.keys(data).sort()).toEqual(
      ['publisher', 'title', 'updated_at'].sort(),
    );
    expect(data).not.toHaveProperty('intent_id');
    expect(titleRow.id).toBe('title-us231');
    expect(touched).toEqual([]);
  });

  it('BP-LIBRARY-CATALOGUE-001 FR-011 two revisions and a create touch no copy, loan, reservation or licence row and keep one title id', async () => {
    const first = await service.updateTitle(
      'title-us231',
      'tenant-us231',
      'librarian-us231',
      { intent_id: 'intent-fr011-update-01', title: 'Revision A' },
    );
    const second = await service.updateTitle(
      'title-us231',
      'tenant-us231',
      'librarian-us231',
      { intent_id: 'intent-fr011-update-02', language: 'fr' },
    );

    expect(first.id).toBe('title-us231');
    expect(second).toEqual(
      expect.objectContaining({
        id: 'title-us231',
        title: 'Revision A',
        language: 'fr',
      }),
    );
    expect(touched).toEqual([]);
    expect(auditWrites.map((a) => a.action)).toEqual(['UPDATE', 'UPDATE']);
    const patchKeys = txTitleUpdateMany.mock.calls.flatMap((c) =>
      Object.keys((c[0] as { data: object }).data),
    );
    expect(patchKeys).not.toEqual(expect.arrayContaining(['total_copies']));
    expect(patchKeys).not.toEqual(expect.arrayContaining(['available_copies']));
  });

  it('US-23.1 rejects copy-count and availability keys on the title request (validated DTO)', () => {
    const update = validateSync(
      plainToInstance(UpdateLibraryTitleDto, {
        title: 'Atlas',
        intent_id: '3c1e2f4a-5b6c-4d7e-8f90-a1b2c3d4e5f6',
        total_copies: 5,
        available_copies: 5,
      }),
      { whitelist: true, forbidNonWhitelisted: true },
    );
    expect(update.map((e) => e.property)).toEqual([
      'total_copies',
      'available_copies',
    ]);
    const forbidden = validateSync(
      plainToInstance(UpdateLibraryTitleDto, { total_copies: 5 }),
      { whitelist: true, forbidNonWhitelisted: true },
    );
    expect(forbidden.length).toBeGreaterThan(0);
    expect(
      validateSync(
        plainToInstance(CreateLibraryTitleDto, {
          title: 'Atlas',
          category: 'reference',
          available_copies: 1,
        }),
        { whitelist: true, forbidNonWhitelisted: true },
      ).length,
    ).toBeGreaterThan(0);
  });
});
