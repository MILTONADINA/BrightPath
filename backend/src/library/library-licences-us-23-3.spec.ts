import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { LibraryLicencesService } from './library-licences.service';
import { LibraryLicenceSeatsService } from './library-licence-seats.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  ChangeLibraryLicenceDto,
  RegisterLibraryLicenceDto,
} from './dto/library-licence.dto';

type Where = Record<string, unknown>;

/**
 * US-23.3 / BP-LIBRARY-LICENCE-REGISTER-001 (FR-016, acceptance
 * BP-LIBRARY-LICENCE-REGISTER-AC-001): a catalogue title or physical copy cannot
 * imply digital use rights, and expired or exhausted concurrent capacity denies
 * new access while release and reconciliation still complete.
 */
const intentTable = () => ({
  findFirst: jest.fn(async () => null),
  create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => data),
});

describe('US-23.3 digital licences grant seats only on active capacity (BP-LIBRARY-LICENCE-REGISTER-AC-001)', () => {
  let licences: LibraryLicencesService;
  let seatsService: LibraryLicenceSeatsService;
  let licenceRow: Record<string, unknown>;
  let seatRows: Array<Record<string, unknown>>;
  let auditWrites: Array<Record<string, unknown>>;
  let touched: string[];
  let lockCalls: number;

  const untouchable = (name: string) =>
    new Proxy(
      {},
      {
        get: (_target, method) => {
          touched.push(`${name}.${String(method)}`);
          throw new Error(`licence operation touched ${name}`);
        },
      },
    );

  const inScope = (row: Record<string, unknown>, where: Where | undefined) => {
    const scoped = where?.organization_id as { in?: string[] } | undefined;
    return !scoped || (scoped.in ?? []).includes(row.organization_id as string);
  };

  const mockPrisma = {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'librarian', organization_id: 'org-s1' }]),
    },
    library_titles: untouchable('library_titles'),
    library_copies: untouchable('library_copies'),
    library_books: untouchable('library_books'),
    $transaction: jest.fn(),
  };

  const activeFuture = () => new Date(Date.now() + 86_400_000 * 30);

  beforeEach(async () => {
    licenceRow = {
      id: 'lic-us233',
      tenant_id: 'tenant-us233',
      organization_id: 'org-s1',
      entitlement_ref: 'ENT-READ-2027',
      concurrency_limit: 2,
      expires_at: activeFuture(),
      version: 1,
    };
    seatRows = [];
    auditWrites = [];
    touched = [];
    lockCalls = 0;

    const tx = {
      library_intents: intentTable(),
      // A seat holder is a user of the licence school (INV-TENANCY-100).
      profiles: {
        findFirst: jest.fn(async ({ where }: { where: Where }) => ({
          id: where.id,
        })),
      },
      $queryRaw: jest.fn(async () => {
        lockCalls += 1;
        return [{ id: licenceRow.id }];
      }),
      library_licences: {
        findFirst: jest.fn(async ({ where }: { where: Where }) =>
          where.id === licenceRow.id && inScope(licenceRow, where)
            ? { ...licenceRow }
            : null,
        ),
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          if (data.entitlement_ref === licenceRow.entitlement_ref) {
            throw new Prisma.PrismaClientKnownRequestError('Unique', {
              code: 'P2002',
              clientVersion: '7.10.0',
            });
          }
          return { id: 'lic-new', ...data };
        }),
        updateMany: jest.fn(
          async ({
            where,
            data,
          }: {
            where: Where;
            data: Record<string, unknown>;
          }) => {
            if (licenceRow.version !== where.version) return { count: 0 };
            licenceRow = { ...licenceRow, ...data };
            return { count: 1 };
          },
        ),
      },
      library_licence_seats: {
        count: jest.fn(
          async ({ where }: { where: Where }) =>
            seatRows.filter(
              (s) =>
                s.licence_id === where.licence_id && s.released_at === null,
            ).length,
        ),
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          const seat = {
            id: `seat-${seatRows.length + 1}`,
            released_at: null,
            ...data,
          };
          seatRows.push(seat);
          return seat;
        }),
        findFirst: jest.fn(async ({ where }: { where: Where }) => {
          const seat = seatRows.find((s) => s.id === where.id);
          if (!seat) return null;
          const lic = where.library_licences !== undefined ? licenceRow : null;
          if (where.library_licences !== undefined && !lic) return null;
          if (
            where.library_licences !== undefined &&
            !inScope(licenceRow, where.library_licences as Where)
          ) {
            return null;
          }
          return { ...seat, library_licences: { ...licenceRow } };
        }),
        updateMany: jest.fn(
          async ({
            where,
            data,
          }: {
            where: Where;
            data: Record<string, unknown>;
          }) => {
            const seat = seatRows.find((s) => s.id === where.id);
            if (!seat || seat.released_at !== null) return { count: 0 };
            Object.assign(seat, data);
            return { count: 1 };
          },
        ),
      },
      library_titles: untouchable('tx.library_titles'),
      library_copies: untouchable('tx.library_copies'),
      library_books: untouchable('tx.library_books'),
      audit_logs: {
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          auditWrites.push(data);
          return data;
        }),
      },
    };
    mockPrisma.$transaction.mockImplementation(
      async (cb: (t: typeof tx) => unknown) => cb(tx),
    );

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LibraryLicencesService,
        LibraryLicenceSeatsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    licences = module.get(LibraryLicencesService);
    seatsService = module.get(LibraryLicenceSeatsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('US-23.3 granting a seat locks the licence and writes only seat and audit rows, never title or copy state', async () => {
    const seat = await seatsService.grantSeat(
      'lic-us233',
      'user-holder-1',
      'tenant-us233',
      'librarian-us233',
      'intent-us233-seat-01',
    );

    expect(seat).toEqual(
      expect.objectContaining({
        licence_id: 'lic-us233',
        holder_id: 'user-holder-1',
      }),
    );
    expect(lockCalls).toBe(1);
    expect(auditWrites).toEqual([
      expect.objectContaining({
        resource_type: 'LibraryLicence',
        action: 'CREATE',
      }),
    ]);
    expect(touched).toEqual([]);
  });

  it('US-23.3 a seat grant is refused once the concurrent capacity is exhausted, with no extra seat', async () => {
    await seatsService.grantSeat(
      'lic-us233',
      'user-a',
      'tenant-us233',
      'librarian-us233',
      'intent-us233-seat-02',
    );
    await seatsService.grantSeat(
      'lic-us233',
      'user-b',
      'tenant-us233',
      'librarian-us233',
      'intent-us233-seat-03',
    );

    await expect(
      seatsService.grantSeat(
        'lic-us233',
        'user-c',
        'tenant-us233',
        'librarian-us233',
        'intent-us233-seat-04',
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(seatRows).toHaveLength(2);
    expect(touched).toEqual([]);
  });

  it('US-23.3 an expired licence denies a new seat but a held seat can still be released', async () => {
    await seatsService.grantSeat(
      'lic-us233',
      'user-a',
      'tenant-us233',
      'librarian-us233',
      'intent-us233-seat-05',
    );
    licenceRow = { ...licenceRow, expires_at: new Date(Date.now() - 1000) };

    await expect(
      seatsService.grantSeat(
        'lic-us233',
        'user-b',
        'tenant-us233',
        'librarian-us233',
        'intent-us233-seat-06',
      ),
    ).rejects.toThrow('Licence is not active');
    expect(seatRows).toHaveLength(1);

    const released = await seatsService.releaseSeat(
      'seat-1',
      'tenant-us233',
      'librarian-us233',
      'intent-us233-seat-07',
    );
    expect(released).toEqual(
      expect.objectContaining({ released_at: expect.any(Date) }),
    );
  });

  it('US-23.3 replaying a seat release returns the first result and frees capacity once', async () => {
    await seatsService.grantSeat(
      'lic-us233',
      'user-a',
      'tenant-us233',
      'librarian-us233',
      'intent-us233-seat-08',
    );
    const first = await seatsService.releaseSeat(
      'seat-1',
      'tenant-us233',
      'librarian-us233',
      'intent-us233-release-01',
    );
    const replay = await seatsService.releaseSeat(
      'seat-1',
      'tenant-us233',
      'librarian-us233',
      'intent-us233-release-01',
    );

    expect(replay.released_at).toEqual(first?.released_at);
    const releaseAudits = auditWrites.filter(
      (a) =>
        a.changes &&
        (a.changes as Record<string, string>).operation ===
          'licence.seat.release',
    );
    expect(releaseAudits).toHaveLength(1);
  });

  it('US-23.3 a licence in another school reads as absent and grants nothing', async () => {
    licenceRow = { ...licenceRow, organization_id: 'org-s2' };

    await expect(
      seatsService.grantSeat(
        'lic-us233',
        'user-x',
        'tenant-us233',
        'librarian-us233',
        'intent-us233-seat-11',
      ),
    ).rejects.toThrow(NotFoundException);
    expect(seatRows).toHaveLength(0);
  });

  it('US-23.3 changing a licence refuses a stale version and a limit below active seats', async () => {
    await seatsService.grantSeat(
      'lic-us233',
      'user-a',
      'tenant-us233',
      'librarian-us233',
      'intent-us233-seat-12',
    );
    await seatsService.grantSeat(
      'lic-us233',
      'user-b',
      'tenant-us233',
      'librarian-us233',
      'intent-us233-seat-13',
    );

    await expect(
      licences.changeLicence('lic-us233', 'tenant-us233', 'librarian-us233', {
        intent_id: 'intent-us233-change-01',
        expected_version: 1,
        concurrency_limit: 1,
      } as ChangeLibraryLicenceDto),
    ).rejects.toThrow('Concurrency limit is below active seats');

    await expect(
      licences.changeLicence('lic-us233', 'tenant-us233', 'librarian-us233', {
        intent_id: 'intent-us233-change-01',
        expected_version: 9,
        concurrency_limit: 3,
      } as ChangeLibraryLicenceDto),
    ).rejects.toThrow(ConflictException);
    expect(licenceRow.concurrency_limit).toBe(2);
    expect(licenceRow.version).toBe(1);
  });

  it('US-23.3 registering a licence stores its exact entitlement, a limit above zero and an expiry', async () => {
    const created = await licences.registerLicence(
      {
        intent_id: 'intent-us233-register-01',
        entitlement_ref: 'ENT-ATLAS-2027',
        concurrency_limit: 5,
        expires_at: '2027-06-30T23:59:59Z',
        organization_id: 'org-s1',
      } as RegisterLibraryLicenceDto & { organization_id: string },
      'tenant-us233',
      'librarian-us233',
    );

    expect(created).toEqual(
      expect.objectContaining({
        entitlement_ref: 'ENT-ATLAS-2027',
        concurrency_limit: 5,
      }),
    );
    expect(touched).toEqual([]);
  });

  it('BP-LIBRARY-LICENCE-REGISTER-001 US-23.3 two seats fill capacity 2, the third is denied, and after expiry a new seat is denied while a return still frees a held seat', async () => {
    const grant = (holder: string, n: number) =>
      seatsService.grantSeat(
        'lic-us233',
        holder,
        'tenant-us233',
        'librarian-us233',
        `intent-reg001-seat-${n}`,
      );
    await grant('user-a', 1);
    await grant('user-b', 2);
    await expect(grant('user-c', 3)).rejects.toThrow(ForbiddenException);
    expect(seatRows.map((s) => s.holder_id)).toEqual(['user-a', 'user-b']);

    licenceRow = { ...licenceRow, expires_at: new Date(Date.now() - 1000) };
    await expect(grant('user-d', 4)).rejects.toThrow('Licence is not active');
    expect(seatRows).toHaveLength(2);

    const returned = await seatsService.releaseSeat(
      'seat-1',
      'tenant-us233',
      'librarian-us233',
      'intent-reg001-release-1',
    );
    expect(returned).toEqual(
      expect.objectContaining({ id: 'seat-1', released_at: expect.any(Date) }),
    );
    expect(seatRows[1].released_at).toBeNull();
    // A catalogue title or physical copy is never read or written to grant rights.
    expect(touched).toEqual([]);
  });

  it('US-23.3 the licence DTO rejects a zero limit, a missing expiry and any title or copy field', () => {
    const base = {
      entitlement_ref: 'ENT-ATLAS-2027',
      intent_id: '3c1e2f4a-5b6c-4d7e-8f90-a1b2c3d4e5f6',
      expires_at: '2027-06-30T23:59:59Z',
    };
    expect(
      validateSync(
        plainToInstance(RegisterLibraryLicenceDto, {
          ...base,
          concurrency_limit: 0,
        }),
        { whitelist: true, forbidNonWhitelisted: true },
      ).map((e) => e.property),
    ).toEqual(['concurrency_limit']);
    expect(
      validateSync(
        plainToInstance(RegisterLibraryLicenceDto, {
          entitlement_ref: 'ENT-A',
          intent_id: '3c1e2f4a-5b6c-4d7e-8f90-a1b2c3d4e5f6',
          concurrency_limit: 2,
        }),
        { whitelist: true, forbidNonWhitelisted: true },
      ).map((e) => e.property),
    ).toEqual(['expires_at']);
    expect(
      validateSync(
        plainToInstance(RegisterLibraryLicenceDto, {
          ...base,
          concurrency_limit: 2,
          title_id: '6f1d5f0e-2a6b-4a8e-9a1c-3b8f7d2e1c00',
        }),
        { whitelist: true, forbidNonWhitelisted: true },
      ).map((e) => e.property),
    ).toEqual(['title_id']);
  });

  it('BP-LIBRARY-LICENCE-REGISTER-001 FR-016 a licence records its exact entitlement, limit and expiry instant, a change moves the version, and a licence changed to expired denies a new seat while a held seat is still returned', async () => {
    const created = (await licences.registerLicence(
      {
        intent_id: 'intent-fr016-register-1',
        entitlement_ref: 'ENT-FR016-2027',
        concurrency_limit: 3,
        expires_at: '2027-06-30T23:59:59Z',
        organization_id: 'org-s1',
      } as RegisterLibraryLicenceDto & { organization_id: string },
      'tenant-us233',
      'librarian-us233',
    )) as unknown as Record<string, unknown>;
    expect(created.entitlement_ref).toBe('ENT-FR016-2027');
    expect(created.concurrency_limit).toBe(3);
    expect(new Date(created.expires_at as Date).toISOString()).toBe(
      '2027-06-30T23:59:59.000Z',
    );
    expect(created.tenant_id).toBe('tenant-us233');
    expect(created.organization_id).toBe('org-s1');

    await seatsService.grantSeat(
      'lic-us233',
      'user-a',
      'tenant-us233',
      'librarian-us233',
      'intent-fr016-seat-1',
    );
    await licences.changeLicence(
      'lic-us233',
      'tenant-us233',
      'librarian-us233',
      {
        intent_id: 'intent-fr016-change-1',
        expected_version: 1,
        expires_at: '2020-01-01T00:00:00Z',
      } as ChangeLibraryLicenceDto,
    );
    expect(licenceRow.version).toBe(2);
    expect(new Date(licenceRow.expires_at as Date).toISOString()).toBe(
      '2020-01-01T00:00:00.000Z',
    );
    expect(licenceRow.entitlement_ref).toBe('ENT-READ-2027');

    await expect(
      seatsService.grantSeat(
        'lic-us233',
        'user-b',
        'tenant-us233',
        'librarian-us233',
        'intent-fr016-seat-2',
      ),
    ).rejects.toThrow('Licence is not active');
    expect(seatRows.map((s) => s.holder_id)).toEqual(['user-a']);

    await seatsService.releaseSeat(
      'seat-1',
      'tenant-us233',
      'librarian-us233',
      'intent-fr016-release-1',
    );
    expect(seatRows[0].released_at).toEqual(expect.any(Date));
    expect(touched).toEqual([]);
  });
});
