import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { LibraryLicenceSeatsService } from './library-licence-seats.service';
import {
  GrantLicenceSeatDto,
  ReleaseLicenceSeatDto,
} from './dto/library-licence.dto';
import { PrismaService } from '../prisma/prisma.service';

type Where = Record<string, unknown>;

const TENANT = 'tenant-fr003-seat';
const SCHOOL = 'org-s1';
const OTHER_SCHOOL = 'org-s2';
const LICENCE = '6d2c1f0e-3b7a-4c8d-9e1f-2a3b4c5d6e70';
const HOLDER_A = '7e3d2a1f-4b8c-4d9e-8f2a-3b4c5d6e7f81';
const HOLDER_B = '8f4e3b2a-5c9d-4e0f-9a3b-4c5d6e7f8092';
const GRANT_INTENT = '3c1b0a9f-2e4d-4f6a-8b1c-5d6e7f8091a2';
const RELEASE_INTENT = '4d2c1b0a-3f5e-4a7b-9c2d-6e7f8091a2b3';

/**
 * FR-003 (BP-LIBRARY-INTENT-001) on the licence seat routes. A seat grant or
 * release takes an intent_id: the first intent performs the effect and records
 * one library_intents row in the same transaction; a same-intent replay returns
 * the seat that intent produced and writes nothing again; the same intent with a
 * different body is refused; an intent held by another school reads as absent.
 */
describe('FR-003 licence seat grant and release carry intent_id (BP-LIBRARY-INTENT-001)', () => {
  let seats: LibraryLicenceSeatsService;
  let seatRows: Array<Record<string, unknown>>;
  let intentRows: Array<Record<string, unknown>>;
  let auditWrites: Array<Record<string, unknown>>;

  const licence = () => ({
    id: LICENCE,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    concurrency_limit: 2,
    expires_at: new Date(Date.now() + 86_400_000 * 30),
    version: 1,
  });

  const inScope = (row: Where, where?: Where) => {
    const scoped = where?.organization_id as { in?: string[] } | undefined;
    return !scoped || (scoped.in ?? []).includes(row.organization_id as string);
  };

  const build = () => {
    const tx = {
      $queryRaw: jest.fn(async () => [{ id: LICENCE }]),
      // A seat holder is a user of the licence school (INV-TENANCY-100).
      profiles: {
        findFirst: jest.fn(async ({ where }: { where: Where }) => ({
          id: where.id,
        })),
      },
      library_licences: {
        findFirst: jest.fn(async ({ where }: { where: Where }) => {
          const row = licence();
          return where.id === LICENCE && inScope(row, where) ? row : null;
        }),
      },
      library_licence_seats: {
        count: jest.fn(
          async () => seatRows.filter((s) => s.released_at === null).length,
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
          const lic = licence();
          if (where.library_licences !== undefined) {
            if (!inScope(lic, where.library_licences as Where)) return null;
            return { ...seat, library_licences: lic };
          }
          return { ...seat };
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
      library_intents: {
        findFirst: jest.fn(async ({ where }: { where: Where }) => {
          const row = intentRows.find(
            (r) =>
              r.tenant_id === where.tenant_id &&
              r.intent_id === where.intent_id,
          );
          return row ? { ...row } : null;
        }),
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          intentRows.push({ ...data });
          return data;
        }),
      },
      audit_logs: {
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          auditWrites.push(data);
          return data;
        }),
      },
    };
    const prisma = {
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'librarian', organization_id: SCHOOL }]),
      },
      $transaction: jest.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)),
    };
    return prisma;
  };

  beforeEach(async () => {
    seatRows = [];
    intentRows = [];
    auditWrites = [];
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LibraryLicenceSeatsService,
        { provide: PrismaService, useValue: build() },
      ],
    }).compile();
    seats = module.get(LibraryLicenceSeatsService);
  });

  it('FR-003 a replayed seat grant with the same intent returns the same seat and grants nothing again', async () => {
    const first = await seats.grantSeat(
      LICENCE,
      HOLDER_A,
      TENANT,
      'librarian-fr003',
      GRANT_INTENT,
    );
    const replay = await seats.grantSeat(
      LICENCE,
      HOLDER_A,
      TENANT,
      'librarian-fr003',
      GRANT_INTENT,
    );

    expect(replay.id).toBe(first.id);
    expect(seatRows).toHaveLength(1);
    expect(intentRows).toHaveLength(1);
    expect(auditWrites).toHaveLength(1);
  });

  it('FR-003 the same grant intent with a different holder is refused with 409', async () => {
    await seats.grantSeat(
      LICENCE,
      HOLDER_A,
      TENANT,
      'librarian-fr003',
      GRANT_INTENT,
    );

    await expect(
      seats.grantSeat(
        LICENCE,
        HOLDER_B,
        TENANT,
        'librarian-fr003',
        GRANT_INTENT,
      ),
    ).rejects.toThrow(ConflictException);
    expect(seatRows).toHaveLength(1);
  });

  it('FR-003 an intent held by another school reads as absent and grants nothing', async () => {
    intentRows.push({
      tenant_id: TENANT,
      organization_id: OTHER_SCHOOL,
      operation: 'licence.seat.grant',
      intent_id: GRANT_INTENT,
      digest: 'elsewhere',
      resource_id: 'seat-foreign',
    });

    await expect(
      seats.grantSeat(
        LICENCE,
        HOLDER_A,
        TENANT,
        'librarian-fr003',
        GRANT_INTENT,
      ),
    ).rejects.toThrow(NotFoundException);
    expect(seatRows).toHaveLength(0);
  });

  it('FR-003 a replayed seat release with the same intent releases once and writes one release audit', async () => {
    const seat = await seats.grantSeat(
      LICENCE,
      HOLDER_A,
      TENANT,
      'librarian-fr003',
      GRANT_INTENT,
    );
    const first = await seats.releaseSeat(
      seat.id,
      TENANT,
      'librarian-fr003',
      RELEASE_INTENT,
    );
    const replay = await seats.releaseSeat(
      seat.id,
      TENANT,
      'librarian-fr003',
      RELEASE_INTENT,
    );

    expect(replay.id).toBe(first.id);
    expect(replay.released_at).toEqual(first.released_at);
    const releaseAudits = auditWrites.filter(
      (a) =>
        (a.changes as Record<string, string> | undefined)?.operation ===
        'licence.seat.release',
    );
    expect(releaseAudits).toHaveLength(1);
  });

  it('FR-003 the seat DTOs require a UUID intent_id', () => {
    const grant = validateSync(
      plainToInstance(GrantLicenceSeatDto, { holder_id: HOLDER_A }),
    );
    const release = validateSync(
      plainToInstance(ReleaseLicenceSeatDto, { intent_id: 'not-a-uuid' }),
    );
    const ok = validateSync(
      plainToInstance(GrantLicenceSeatDto, {
        holder_id: HOLDER_A,
        intent_id: GRANT_INTENT,
      }),
    );

    expect(grant.some((e) => e.property === 'intent_id')).toBe(true);
    expect(release.some((e) => e.property === 'intent_id')).toBe(true);
    expect(ok).toHaveLength(0);
  });
});
