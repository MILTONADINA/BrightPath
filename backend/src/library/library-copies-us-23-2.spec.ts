import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { LibraryCopiesService } from './library-copies.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  RegisterLibraryCopyDto,
  RetireLibraryCopyDto,
} from './dto/library-copy.dto';

/**
 * US-23.2 / BP-LIBRARY-COPY-REGISTER-001 (FR-012, acceptance
 * BP-LIBRARY-COPY-REGISTER-AC-001): a duplicated copy identifier or a
 * wrong-school acquisition cannot inflate availability, and retiring a copy
 * preserves loan history without closing an outstanding loan.
 */
const intentTable = () => ({
  findFirst: jest.fn(async () => null),
  create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => data),
});

describe('US-23.2 physical copies are scoped, unique and retired without closing loans (BP-LIBRARY-COPY-REGISTER-AC-001)', () => {
  let service: LibraryCopiesService;
  let copyRow: Record<string, unknown> | null;
  let copyIds: string[];
  let custodyWrites: Array<Record<string, unknown>>;
  let auditWrites: Array<Record<string, unknown>>;
  let touched: string[];
  let openLoanCount: number;
  let titleExists: boolean;
  let loanUpdates: jest.Mock;
  let duplicateReadMisses: boolean;
  let copyWheres: Array<Record<string, unknown>>;
  let copyUpdateMany: jest.Mock;

  const untouchable = (name: string) =>
    new Proxy(
      {},
      {
        get: (_target, method) => {
          touched.push(`${name}.${String(method)}`);
          throw new Error(`copy operation touched ${name}`);
        },
      },
    );

  const mockPrisma = {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'librarian', organization_id: 'org-s1' }]),
    },
    library_books: untouchable('library_books'),
    library_reservations: untouchable('library_reservations'),
    library_fines: untouchable('library_fines'),
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    copyRow = null;
    copyIds = [];
    custodyWrites = [];
    auditWrites = [];
    touched = [];
    openLoanCount = 0;
    titleExists = true;
    loanUpdates = jest.fn();
    duplicateReadMisses = false;
    copyWheres = [];

    const tx = {
      library_intents: intentTable(),
      library_titles: {
        findFirst: jest.fn(async () =>
          titleExists ? { id: 'title-us232', organization_id: 'org-s1' } : null,
        ),
      },
      library_copies: {
        findFirst: jest.fn(
          async ({ where }: { where: Record<string, unknown> }) => {
            if (where.copy_identifier !== undefined) {
              if (duplicateReadMisses) return null;
              return copyRow &&
                copyRow.copy_identifier === where.copy_identifier
                ? { id: copyRow.id }
                : null;
            }
            copyWheres.push(where);
            const scoped = where.organization_id as
              { in?: string[] } | undefined;
            if (
              copyRow &&
              scoped?.in &&
              !scoped.in.includes(copyRow.organization_id as string)
            ) {
              return null;
            }
            return copyRow ? { ...copyRow } : null;
          },
        ),
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          if (copyRow && copyRow.copy_identifier === data.copy_identifier) {
            throw new Prisma.PrismaClientKnownRequestError(
              'Unique constraint',
              {
                code: 'P2002',
                clientVersion: '7.10.0',
              },
            );
          }
          const created = { id: 'copy-us232', ...data };
          copyRow = created;
          copyIds.push(created.id);
          return created;
        }),
        updateMany: jest.fn(
          async ({
            where,
            data,
          }: {
            where: Record<string, unknown>;
            data: Record<string, unknown>;
          }) => {
            if (!copyRow) return { count: 0 };
            if (
              copyRow.status !== where.status ||
              copyRow.custody_version !== where.custody_version
            ) {
              return { count: 0 };
            }
            copyRow = { ...copyRow, ...data };
            return { count: 1 };
          },
        ),
      },
      library_copy_custody: {
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          custodyWrites.push(data);
          return data;
        }),
      },
      library_borrowings: {
        count: jest.fn(async () => openLoanCount),
        updateMany: loanUpdates,
      },
      library_books: untouchable('tx.library_books'),
      library_reservations: untouchable('tx.library_reservations'),
      audit_logs: {
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          auditWrites.push(data);
          return data;
        }),
      },
    };
    copyUpdateMany = tx.library_copies.updateMany;
    mockPrisma.$transaction.mockImplementation(
      async (cb: (t: typeof tx) => unknown) => cb(tx),
    );

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LibraryCopiesService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(LibraryCopiesService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  const register = (overrides: Partial<RegisterLibraryCopyDto> = {}) =>
    service.registerCopy(
      {
        intent_id: 'intent-us232-register-01',
        title_id: 'title-us232',
        copy_identifier: 'C-001',
        organization_id: 'org-s1',
        ...overrides,
      } as RegisterLibraryCopyDto & { organization_id: string },
      'tenant-us232',
      'librarian-us232',
    );

  it('US-23.2 registering a copy writes the copy, its first custody event and audit, and no counter', async () => {
    const created = await register();

    expect(created).toEqual(
      expect.objectContaining({
        copy_identifier: 'C-001',
        status: 'available',
        custody_version: 1,
        organization_id: 'org-s1',
      }),
    );
    expect(custodyWrites).toEqual([
      expect.objectContaining({ version: 1, event: 'registered' }),
    ]);
    expect(auditWrites).toEqual([
      expect.objectContaining({
        resource_type: 'LibraryCopy',
        action: 'CREATE',
      }),
    ]);
    expect(touched).toEqual([]);
  });

  it('FR-012 a duplicated copy identifier in the same tenant and school is refused with no second copy or custody event', async () => {
    await register();

    await expect(register()).rejects.toThrow(ConflictException);
    expect(copyIds).toHaveLength(1);
    expect(custodyWrites).toHaveLength(1);
    expect(auditWrites).toHaveLength(1);
    expect(touched).toEqual([]);
  });

  it('FR-012 a unique-index race on the copy identifier is reported as a conflict, not a server error', async () => {
    // Another request committed C-RACE after this request's duplicate read.
    copyRow = { id: 'copy-race', copy_identifier: 'C-RACE' };
    duplicateReadMisses = true;

    await expect(register({ copy_identifier: 'C-RACE' })).rejects.toThrow(
      ConflictException,
    );
    expect(custodyWrites).toHaveLength(0);
    expect(auditWrites).toHaveLength(0);
  });

  it('US-23.2 a wrong-school acquisition is refused by the actor scope with no copy row', async () => {
    await expect(register({ organization_id: 'org-s2' })).rejects.toThrow(
      ForbiddenException,
    );
    expect(copyIds).toHaveLength(0);
    expect(custodyWrites).toHaveLength(0);
    expect(auditWrites).toHaveLength(0);
    expect(touched).toEqual([]);
  });

  it('US-23.2 a title that belongs to another school reads as absent and creates no copy', async () => {
    titleExists = false;

    await expect(register()).rejects.toThrow('Title not found');
    expect(copyIds).toHaveLength(0);
    expect(custodyWrites).toHaveLength(0);
  });

  it('US-23.2 retiring a copy with an open loan is refused and closes nothing', async () => {
    copyRow = {
      id: 'copy-us232',
      tenant_id: 'tenant-us232',
      organization_id: 'org-s1',
      copy_identifier: 'C-001',
      status: 'available',
      custody_version: 1,
      condition: 'good',
    };
    openLoanCount = 1;

    await expect(
      service.retireCopy(
        'copy-us232',
        1,
        'tenant-us232',
        'librarian-us232',
        'intent-us232-retire-01',
      ),
    ).rejects.toThrow('Copy has an open loan and cannot be retired');
    expect(copyRow).toEqual(
      expect.objectContaining({ status: 'available', custody_version: 1 }),
    );
    expect(loanUpdates).not.toHaveBeenCalled();
    expect(custodyWrites).toHaveLength(0);
  });

  it('US-23.2 retiring at a stale custody version is refused with no status change', async () => {
    copyRow = {
      id: 'copy-us232',
      organization_id: 'org-s1',
      copy_identifier: 'C-001',
      status: 'available',
      custody_version: 3,
      condition: 'fair',
    };

    await expect(
      service.retireCopy(
        'copy-us232',
        2,
        'tenant-us232',
        'librarian-us232',
        'intent-us232-retire-01',
      ),
    ).rejects.toThrow(ConflictException);
    expect(copyRow).toEqual(
      expect.objectContaining({ status: 'available', custody_version: 3 }),
    );
    expect(custodyWrites).toHaveLength(0);
  });

  it('US-23.2 retiring the current version appends a retired custody event and keeps loan history', async () => {
    copyRow = {
      id: 'copy-us232',
      organization_id: 'org-s1',
      copy_identifier: 'C-001',
      status: 'available',
      custody_version: 1,
      condition: 'fair',
    };

    const retired = await service.retireCopy(
      'copy-us232',
      1,
      'tenant-us232',
      'librarian-us232',
      'intent-us232-retire-01',
    );

    expect(retired).toEqual(
      expect.objectContaining({ status: 'retired', custody_version: 2 }),
    );
    expect(custodyWrites).toEqual([
      expect.objectContaining({
        version: 2,
        event: 'retired',
        condition: 'fair',
      }),
    ]);
    expect(loanUpdates).not.toHaveBeenCalled();
    expect(touched).toEqual([]);
  });

  it('BP-LIBRARY-COPY-REGISTER-001 US-23.2 a refused duplicate and a refused wrong-school acquisition leave exactly one available copy and no inflated availability', async () => {
    const first = await register();
    await expect(register()).rejects.toThrow(ConflictException);
    await expect(
      register({ copy_identifier: 'C-002', organization_id: 'org-s2' }),
    ).rejects.toThrow(ForbiddenException);

    expect(copyIds).toEqual(['copy-us232']);
    expect(first).toEqual(
      expect.objectContaining({
        tenant_id: 'tenant-us232',
        organization_id: 'org-s1',
        status: 'available',
        custody_version: 1,
      }),
    );
    expect(custodyWrites).toHaveLength(1);
    expect(auditWrites).toHaveLength(1);
    expect(touched).toEqual([]);
  });

  it('BP-LIBRARY-COPY-REGISTER-001 FR-012 retirement is a compare-and-set on status and version and appends a version+1 custody event', async () => {
    copyRow = {
      id: 'copy-us232',
      tenant_id: 'tenant-us232',
      organization_id: 'org-s1',
      copy_identifier: 'C-001',
      status: 'available',
      custody_version: 4,
      condition: 'good',
    };

    const retired = await service.retireCopy(
      'copy-us232',
      4,
      'tenant-us232',
      'librarian-us232',
      'intent-fr012-retire-01',
    );

    expect(retired).toEqual(
      expect.objectContaining({ status: 'retired', custody_version: 5 }),
    );
    expect(custodyWrites).toEqual([
      expect.objectContaining({ version: 5, event: 'retired' }),
    ]);
    expect(loanUpdates).not.toHaveBeenCalled();
    expect(touched).toEqual([]);
  });

  it('feature 23 BP-GLOBAL-AC-003 FR-001 retiring derives scope from the actor: the lookup predicates tenant and school, and a sibling-school copy is a uniform not-found with no write', async () => {
    copyRow = {
      id: 'copy-s2',
      tenant_id: 'tenant-us232',
      organization_id: 'org-s2',
      copy_identifier: 'C-900',
      status: 'available',
      custody_version: 1,
      condition: 'good',
    };

    const err: unknown = await service
      .retireCopy(
        'copy-s2',
        1,
        'tenant-us232',
        'librarian-us232',
        'intent-fr001-retire-01',
      )
      .then(
        () => undefined,
        (e: unknown) => e,
      );

    expect(err).toBeInstanceOf(NotFoundException);
    expect((err as Error).message).not.toContain('org-s2');
    expect((err as Error).message).not.toContain('tenant-us232');
    expect(copyWheres).toHaveLength(1);
    expect(copyWheres[0]).toEqual(
      expect.objectContaining({
        id: 'copy-s2',
        tenant_id: 'tenant-us232',
        organization_id: { in: ['org-s1'] },
      }),
    );
    expect(copyRow).toEqual(
      expect.objectContaining({ status: 'available', custody_version: 1 }),
    );
    expect(custodyWrites).toHaveLength(0);
    expect(auditWrites).toHaveLength(0);
  });

  it('BP-LIBRARY-CUSTODY-001 FR-008 availability moves only by a compare-and-set custody transition: a lost race writes no event and the winning retire appends version+1 with no counter field', async () => {
    copyRow = {
      id: 'copy-us232',
      tenant_id: 'tenant-us232',
      organization_id: 'org-s1',
      copy_identifier: 'C-001',
      status: 'available',
      custody_version: 1,
      condition: 'good',
    };

    await service.retireCopy(
      'copy-us232',
      1,
      'tenant-us232',
      'librarian-us232',
      'intent-fr008-retire-01',
    );
    await expect(
      service.retireCopy(
        'copy-us232',
        1,
        'tenant-us232',
        'librarian-us232',
        'intent-fr008-retire-02',
      ),
    ).rejects.toThrow(ConflictException);

    expect(copyUpdateMany).toHaveBeenCalledTimes(1);
    const { where, data } = copyUpdateMany.mock.calls[0][0] as {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
    };
    expect(where).toEqual(
      expect.objectContaining({
        id: 'copy-us232',
        tenant_id: 'tenant-us232',
        status: 'available',
        custody_version: 1,
      }),
    );
    expect(data).toEqual(
      expect.objectContaining({ status: 'retired', custody_version: 2 }),
    );
    expect(Object.keys(data)).not.toEqual(
      expect.arrayContaining(['available_copies']),
    );
    expect(custodyWrites).toEqual([
      expect.objectContaining({ version: 2, event: 'retired' }),
    ]);
    expect(touched).toEqual([]);
  });

  it('US-23.2 the copy request DTOs reject an unsafe identifier and any availability key', () => {
    const badId = validateSync(
      plainToInstance(RegisterLibraryCopyDto, {
        title_id: '6f1d5f0e-2a6b-4a8e-9a1c-3b8f7d2e1c00',
        copy_identifier: '../C 001',
        intent_id: '3c1e2f4a-5b6c-4d7e-8f90-a1b2c3d4e5f6',
      }),
      { whitelist: true, forbidNonWhitelisted: true },
    );
    expect(badId.map((e) => e.property)).toEqual(['copy_identifier']);

    const counterKey = validateSync(
      plainToInstance(RegisterLibraryCopyDto, {
        title_id: '6f1d5f0e-2a6b-4a8e-9a1c-3b8f7d2e1c00',
        copy_identifier: 'C-002',
        intent_id: '3c1e2f4a-5b6c-4d7e-8f90-a1b2c3d4e5f6',
        available_copies: 9,
      }),
      { whitelist: true, forbidNonWhitelisted: true },
    );
    expect(counterKey.map((e) => e.property)).toEqual(['available_copies']);

    expect(
      validateSync(
        plainToInstance(RetireLibraryCopyDto, {
          expected_version: 0,
          intent_id: '3c1e2f4a-5b6c-4d7e-8f90-a1b2c3d4e5f6',
        }),
        {
          whitelist: true,
          forbidNonWhitelisted: true,
        },
      ).map((e) => e.property),
    ).toEqual(['expected_version']);
  });
});
