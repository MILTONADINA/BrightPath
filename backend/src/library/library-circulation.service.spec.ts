import {
  BadRequestException,
  ForbiddenException,
  GoneException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { LibraryCirculationService } from './library-circulation.service';
import { LIBRARY_EXPIRY_SWEEP } from './library-reservation-cancel.helper';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateReservationDto } from './dto/library.dto';

// PENDING-MIGRATION-COVERAGE: library_copies @ 20261027000100_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_licences @ 20261027000100_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_intents @ 20261027000100_bpa_library.sql

// Real v4 UUIDs (variant nibble in [89ab]) for fixtures.
const TENANT = '7f1c9a2e-4b6d-4f8a-9c21-2a5e6d7b8c90';
const CALLER = 'a3b8e1d2-5c4f-4a9b-8d62-1f0e9c7b6a54';
const OWN_STUDENT = 'b1c2d3e4-6f70-4a8b-9c1d-2e3f4a5b6c7d';
const OTHER_STUDENT = 'c2d3e4f5-7081-4b9c-8d2e-3f4a5b6c7d8e';
const OTHER_TENANT = '1b2c3d4e-5f60-4a71-8b82-9c0d1e2f3a4b';
const COPY = 'd3e4f5a6-8192-4ca1-9e3f-4a5b6c7d8e9f';
const RESERVATION = 'e4f5a6b7-92a3-4db2-8f41-5b6c7d8e9f01';
const SCHOOL_A = 'f5a6b7c8-a3b4-4ec3-9051-6c7d8e9f0a12';
const SCHOOL_B = 'a6b7c8d9-b4c5-4fd4-8162-7d8e9f0a1b23';
const OWN_STAFF = 'b7c8d9ea-c5d6-4ae5-9273-8e9f0a1b2c34';
const INTENT = '0a1b2c3d-4e5f-4a6b-8c7d-8e9f0a1b2c3d';
const REACHED_COMMIT = 'REACHED_THE_COMMIT_TRANSACTION';

// NOT NULL school columns: the list alone, never a `{ organization_id: null }` arm.
const schoolScope = (...ids: string[]) => ({
  organization_id: { in: ids },
});

/**
 * Service-level authority and scope boundaries of the circulation facade. The
 * money, custody and idempotency behaviour is proven against the in-memory
 * custody database in library.service.spec.ts; these cases pin the decisions
 * made BEFORE a transaction opens (who may act, in which school), using plain
 * mocks so a regression names the exact predicate that moved.
 */
describe('LibraryCirculationService', () => {
  let service: LibraryCirculationService;

  const prisma: any = {
    user_roles: { findMany: jest.fn() },
    students: { findFirst: jest.fn() },
    staff: { findFirst: jest.fn() },
    library_copies: { findFirst: jest.fn() },
    library_licences: { findFirst: jest.fn() },
    library_intents: { findFirst: jest.fn() },
    library_reservations: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      groupBy: jest.fn(),
    },
    library_fines: { findMany: jest.fn() },
    $transaction: jest.fn(),
  };

  /** Declare the caller's role rows for the authority resolvers. */
  const roles = (...rows: Array<[string, string | null]>) =>
    prisma.user_roles.findMany.mockResolvedValue(
      rows.map(([role, organization_id]) => ({ role, organization_id })),
    );

  beforeEach(() => {
    jest.resetAllMocks();
    service = new LibraryCirculationService(prisma as PrismaService);
    prisma.students.findFirst.mockResolvedValue(null);
    prisma.staff.findFirst.mockResolvedValue(null);
    prisma.library_intents.findFirst.mockResolvedValue(null);
    prisma.library_copies.findFirst.mockResolvedValue({
      organization_id: SCHOOL_A,
    });
    prisma.$transaction.mockRejectedValue(new Error(REACHED_COMMIT));
  });

  const actor = { tenantId: TENANT, userId: CALLER };
  const hour = 3_600_000;
  const reservation = (over: Partial<CreateReservationDto> = {}) =>
    ({
      intent_id: INTENT,
      target_kind: 'COPY',
      target_id: COPY,
      expires_at: new Date(Date.now() + 24 * hour).toISOString(),
      ...over,
    }) as CreateReservationDto;

  describe('reserve: whose reservation is it (R46-01 successor)', () => {
    it('DENIES an incomplete caller identity before any lookup (403)', async () => {
      await expect(
        service.reserve({ tenantId: '', userId: CALLER }, reservation()),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('DENIES a caller with no role in the tenant (403, nothing created)', async () => {
      roles();
      await expect(
        service.reserve(actor, reservation()),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.library_copies.findFirst).not.toHaveBeenCalled();
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('resolves the target inside the caller school scope; a foreign target is a uniform 404', async () => {
      roles(['student', SCHOOL_A]);
      prisma.library_copies.findFirst.mockResolvedValue(null);
      await expect(
        service.reserve(actor, reservation()),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.library_copies.findFirst).toHaveBeenCalledWith({
        where: { id: COPY, tenant_id: TENANT, ...schoolScope(SCHOOL_A) },
        select: { organization_id: true },
      });
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('DENIES a STUDENT-role caller whose students row is missing or soft-deleted (403, no transaction)', async () => {
      roles(['student', SCHOOL_A]);
      await expect(
        service.reserve(actor, reservation()),
      ).rejects.toBeInstanceOf(ForbiddenException);
      // The own-record lookup demands a live row in the TARGET school.
      expect(prisma.students.findFirst).toHaveBeenCalledWith({
        where: {
          profile_id: CALLER,
          tenant_id: TENANT,
          organization_id: SCHOOL_A,
          deleted_at: null,
        },
        select: { id: true },
      });
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('pins self-service to the caller own record: a foreign borrower_id is a uniform 404', async () => {
      roles(['student', SCHOOL_A]);
      prisma.students.findFirst.mockResolvedValue({ id: OWN_STUDENT });
      await expect(
        service.reserve(
          actor,
          reservation({
            borrower_type: 'student',
            borrower_id: OTHER_STUDENT,
          }),
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('accepts self-service that names the caller own record', async () => {
      roles(['student', SCHOOL_A]);
      prisma.students.findFirst.mockResolvedValue({ id: OWN_STUDENT });
      await expect(
        service.reserve(
          actor,
          reservation({ borrower_type: 'student', borrower_id: OWN_STUDENT }),
        ),
      ).rejects.toThrow(REACHED_COMMIT);
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    });

    it('lets a librarian name a borrower, validated inside the target school', async () => {
      roles(['librarian', SCHOOL_A]);
      prisma.students.findFirst.mockImplementation(
        ({ where }: { where: { id?: string } }) =>
          Promise.resolve(
            where.id === OTHER_STUDENT ? { id: OTHER_STUDENT } : null,
          ),
      );
      await expect(
        service.reserve(
          actor,
          reservation({
            borrower_type: 'student',
            borrower_id: OTHER_STUDENT,
          }),
        ),
      ).rejects.toThrow(REACHED_COMMIT);
      expect(prisma.students.findFirst).toHaveBeenCalledWith({
        where: {
          id: OTHER_STUDENT,
          tenant_id: TENANT,
          organization_id: SCHOOL_A,
          deleted_at: null,
        },
        select: { id: true },
      });
    });

    it('rejects a delegated borrower who is not in the target school (uniform 404)', async () => {
      roles(['librarian', SCHOOL_A]);
      await expect(
        service.reserve(
          actor,
          reservation({
            borrower_type: 'student',
            borrower_id: OTHER_STUDENT,
          }),
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('does not delegate to a teacher, who acts only as themself', async () => {
      roles(['teacher', SCHOOL_A]);
      prisma.staff.findFirst.mockResolvedValue({ id: OWN_STAFF });
      await expect(
        service.reserve(
          actor,
          reservation({
            borrower_type: 'student',
            borrower_id: OTHER_STUDENT,
          }),
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('does not borrow desk authority from another school', async () => {
      roles(['librarian', SCHOOL_B], ['student', SCHOOL_A]);
      prisma.students.findFirst.mockResolvedValue({ id: OWN_STUDENT });
      await expect(
        service.reserve(
          actor,
          reservation({
            borrower_type: 'student',
            borrower_id: OTHER_STUDENT,
          }),
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('rejects an expiry that is not in the future (422, nothing created)', async () => {
      roles(['student', SCHOOL_A]);
      prisma.students.findFirst.mockResolvedValue({ id: OWN_STUDENT });
      await expect(
        service.reserve(
          actor,
          reservation({
            expires_at: new Date(Date.now() - hour).toISOString(),
          }),
        ),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('refuses a seat on an already expired licence (410, nothing created)', async () => {
      roles(['student', SCHOOL_A]);
      prisma.students.findFirst.mockResolvedValue({ id: OWN_STUDENT });
      prisma.library_licences.findFirst.mockResolvedValue({
        organization_id: SCHOOL_A,
        expires_at: new Date(Date.now() - hour),
      });
      await expect(
        service.reserve(actor, reservation({ target_kind: 'LICENCE' })),
      ).rejects.toBeInstanceOf(GoneException);
      expect(prisma.library_copies.findFirst).not.toHaveBeenCalled();
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('returns the first result when a concurrent request with the same intent wins the insert', async () => {
      roles(['student', SCHOOL_A]);
      prisma.students.findFirst.mockResolvedValue({ id: OWN_STUDENT });
      let winner: Record<string, unknown> | null = null;
      prisma.$transaction.mockImplementation(
        (work: (tx: unknown) => Promise<unknown>) =>
          work({
            library_intents: {
              create: ({ data }: { data: Record<string, unknown> }) => {
                winner = data;
                throw new Prisma.PrismaClientKnownRequestError('duplicate', {
                  code: 'P2002',
                  clientVersion: 'test',
                });
              },
            },
          }),
      );
      // The first replay finds nothing; after the lost insert it finds the
      // winner's row, whose digest is by construction the same request.
      prisma.library_intents.findFirst
        .mockResolvedValueOnce(null)
        .mockImplementationOnce(() =>
          Promise.resolve({
            operation: winner?.operation,
            actor_id: winner?.actor_id,
            digest: winner?.digest,
            outcome: 'OK',
            result_ref: RESERVATION,
            reason: null,
          }),
        );
      prisma.library_reservations.findFirst.mockResolvedValue({
        id: RESERVATION,
        organization_id: SCHOOL_A,
        target_kind: 'COPY',
        target_id: COPY,
        student_id: OWN_STUDENT,
        staff_id: null,
        expiry_date: new Date('2026-10-11T08:00:00.000Z'),
        status: 'active',
      });

      await expect(service.reserve(actor, reservation())).resolves.toEqual({
        id: RESERVATION,
        organization_id: SCHOOL_A,
        target_kind: 'COPY',
        target_id: COPY,
        student_id: OWN_STUDENT,
        staff_id: null,
        expiry_date: '2026-10-11T08:00:00.000Z',
        status: 'active',
      });
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    });
  });

  describe('cancelReservation: who may cancel (R46-01 successor)', () => {
    const held = (over: Record<string, unknown> = {}) => ({
      id: RESERVATION,
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      target_kind: 'COPY',
      target_id: COPY,
      student_id: OWN_STUDENT,
      staff_id: null,
      expiry_date: new Date('2026-10-11T08:00:00.000Z'),
      status: 'active',
      ...over,
    });

    it('throws 404 when the reservation is not in the caller school scope', async () => {
      roles(['student', SCHOOL_A]);
      prisma.library_reservations.findFirst.mockResolvedValue(null);
      await expect(
        service.cancelReservation(actor, RESERVATION, INTENT),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.library_reservations.findFirst).toHaveBeenCalledWith({
        where: {
          id: RESERVATION,
          tenant_id: TENANT,
          target_kind: { not: null },
          ...schoolScope(SCHOOL_A),
        },
      });
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('DENIES a caller with no role in the tenant (403)', async () => {
      roles();
      await expect(
        service.cancelReservation(actor, RESERVATION, INTENT),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.library_reservations.findFirst).not.toHaveBeenCalled();
    });

    it('allows a STUDENT to cancel their OWN reservation', async () => {
      roles(['student', SCHOOL_A]);
      prisma.library_reservations.findFirst.mockResolvedValue(held());
      prisma.students.findFirst.mockResolvedValue({ id: OWN_STUDENT });
      await expect(
        service.cancelReservation(actor, RESERVATION, INTENT),
      ).rejects.toThrow(REACHED_COMMIT);
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    });

    it("rejects a STUDENT cancelling another student's reservation (uniform 404, nothing released)", async () => {
      roles(['student', SCHOOL_A]);
      prisma.library_reservations.findFirst.mockResolvedValue(
        held({ student_id: OTHER_STUDENT }),
      );
      prisma.students.findFirst.mockResolvedValue({ id: OWN_STUDENT });
      await expect(
        service.cancelReservation(actor, RESERVATION, INTENT),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('rejects a STUDENT whose students row is missing or soft-deleted (uniform 404, nothing released)', async () => {
      roles(['student', SCHOOL_A]);
      prisma.library_reservations.findFirst.mockResolvedValue(held());
      await expect(
        service.cancelReservation(actor, RESERVATION, INTENT),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('allows a staff borrower to cancel their OWN staff reservation', async () => {
      roles(['teacher', SCHOOL_A]);
      prisma.library_reservations.findFirst.mockResolvedValue(
        held({ student_id: null, staff_id: OWN_STAFF }),
      );
      prisma.staff.findFirst.mockResolvedValue({ id: OWN_STAFF });
      await expect(
        service.cancelReservation(actor, RESERVATION, INTENT),
      ).rejects.toThrow(REACHED_COMMIT);
    });

    it("does not let a teacher cancel another borrower's reservation", async () => {
      roles(['teacher', SCHOOL_A]);
      prisma.library_reservations.findFirst.mockResolvedValue(held());
      prisma.staff.findFirst.mockResolvedValue({ id: OWN_STAFF });
      await expect(
        service.cancelReservation(actor, RESERVATION, INTENT),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it.each([['librarian'], ['admin']])(
      'allows a %s desk role to cancel any reservation in the school',
      async (role) => {
        roles([role, SCHOOL_A]);
        prisma.library_reservations.findFirst.mockResolvedValue(
          held({ student_id: OTHER_STUDENT }),
        );
        await expect(
          service.cancelReservation(actor, RESERVATION, INTENT),
        ).rejects.toThrow(REACHED_COMMIT);
        expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      },
    );
  });

  describe('claim and fine lists (INV-TENANCY-002)', () => {
    const claimRow = (id: string) => ({
      id,
      organization_id: SCHOOL_A,
      target_kind: 'COPY',
      target_id: COPY,
      student_id: OWN_STUDENT,
      staff_id: null,
      expiry_date: new Date('2026-10-11T08:00:00.000Z'),
      status: 'active',
      created_at: new Date('2026-10-10T08:00:00.000Z'),
    });

    it('lists only the claims of the caller school, keyset-paged and newest first', async () => {
      roles(['librarian', SCHOOL_A]);
      prisma.library_reservations.findMany.mockResolvedValue([
        claimRow(RESERVATION),
      ]);
      prisma.library_reservations.count.mockResolvedValue(1);

      const page = await service.findReservations(TENANT, CALLER, {
        studentId: OWN_STUDENT,
      });

      const where = {
        tenant_id: TENANT,
        target_kind: { not: null },
        ...schoolScope(SCHOOL_A),
        student_id: OWN_STUDENT,
      };
      expect(prisma.library_reservations.findMany).toHaveBeenCalledWith({
        where,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: 26,
      });
      expect(prisma.library_reservations.count).toHaveBeenCalledWith({
        where,
      });
      expect(page.data).toEqual([
        expect.objectContaining({
          id: RESERVATION,
          expiry_date: '2026-10-11T08:00:00.000Z',
        }),
      ]);
      expect(page.meta).toEqual({
        total: 1,
        limit: 25,
        hasMore: false,
        nextCursor: null,
      });
    });

    it('declares an incomplete page with a continuation cursor and resumes from it', async () => {
      roles(['librarian', SCHOOL_A]);
      const ids = [RESERVATION, OTHER_STUDENT, OWN_STAFF];
      prisma.library_reservations.findMany.mockResolvedValue(ids.map(claimRow));
      prisma.library_reservations.count.mockResolvedValue(9);

      const page = await service.findReservations(TENANT, CALLER, {
        limit: 2,
      });

      expect(prisma.library_reservations.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 3 }),
      );
      expect(page.data).toHaveLength(2);
      expect(page.meta).toMatchObject({ total: 9, limit: 2, hasMore: true });
      const cursor = page.meta.nextCursor as string;
      expect(cursor).toEqual(expect.any(String));

      prisma.library_reservations.findMany.mockResolvedValue([]);
      await service.findReservations(TENANT, CALLER, { limit: 2, cursor });
      expect(prisma.library_reservations.findMany).toHaveBeenLastCalledWith(
        expect.objectContaining({
          cursor: { id: OWN_STAFF },
          skip: 0,
        }),
      );
    });

    it('rejects a cursor whose row lies outside the caller scope, like an unknown id', async () => {
      roles(['librarian', SCHOOL_A]);
      prisma.library_reservations.findMany.mockResolvedValue(
        [RESERVATION, OTHER_STUDENT, OWN_STAFF].map(claimRow),
      );
      prisma.library_reservations.count.mockResolvedValue(9);
      const page = await service.findReservations(TENANT, CALLER, {
        limit: 2,
      });
      const cursor = page.meta.nextCursor as string;

      prisma.library_reservations.findMany.mockClear();
      prisma.library_reservations.count.mockImplementation(
        async ({ where }: { where: { id?: string } }) => (where.id ? 0 : 9),
      );
      await expect(
        service.findReservations(TENANT, CALLER, { limit: 2, cursor }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.library_reservations.count).toHaveBeenCalledWith({
        where: expect.objectContaining({
          tenant_id: TENANT,
          id: OWN_STAFF,
        }),
      });
      expect(prisma.library_reservations.findMany).not.toHaveBeenCalled();
    });

    it('rejects a malformed cursor before any read of claims', async () => {
      roles(['librarian', SCHOOL_A]);
      await expect(
        service.findReservations(TENANT, CALLER, { cursor: 'not-a-cursor' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.library_reservations.findMany).not.toHaveBeenCalled();
    });

    it('DENIES the claim and fine lists to a caller without a desk role', async () => {
      roles(['student', SCHOOL_A]);
      await expect(
        service.findReservations(TENANT, CALLER),
      ).rejects.toBeInstanceOf(ForbiddenException);
      await expect(service.findFines(TENANT, CALLER)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(prisma.library_reservations.findMany).not.toHaveBeenCalled();
      expect(prisma.library_fines.findMany).not.toHaveBeenCalled();
    });

    it('scopes fines through the loan book school with status and student filters', async () => {
      roles(['admin', SCHOOL_A]);
      prisma.library_fines.findMany.mockResolvedValue([]);

      await service.findFines(TENANT, CALLER, {
        status: 'pending',
        studentId: OWN_STUDENT,
      });

      expect(prisma.library_fines.findMany).toHaveBeenCalledWith({
        where: {
          tenant_id: TENANT,
          library_borrowings: {
            library_books: schoolScope(SCHOOL_A),
          },
          status: 'pending',
          student_id: OWN_STUDENT,
        },
        include: { library_borrowings: { include: { library_books: true } } },
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        skip: 0,
        take: 26,
      });
    });

    it('REGRESSION: 250 fines are all reachable and totals are not cut at 100', async () => {
      roles(['admin', SCHOOL_A]);
      const all = Array.from({ length: 250 }, (_, i) => ({
        id: `fine-${String(i).padStart(3, '0')}`,
        amount: '2.00',
      }));
      prisma.library_fines.findMany.mockImplementation(
        ({ skip, take }: { skip: number; take: number }) =>
          Promise.resolve(all.slice(skip, skip + take)),
      );

      const seen: Array<{ id: string; amount: string }> = [];
      for (let page = 1; ; page++) {
        const result = await service.findFines(TENANT, CALLER, {
          page,
          limit: 100,
        });
        expect(result.data.length).toBeLessThanOrEqual(100);
        seen.push(...result.data);
        if (!result.meta.hasMore) break;
      }

      expect(seen).toHaveLength(250);
      expect(new Set(seen.map((f) => f.id)).size).toBe(250);
      for (const [args] of prisma.library_fines.findMany.mock.calls) {
        expect(args.where).toMatchObject({ tenant_id: TENANT });
      }
    });

    it('keeps an empty-string studentId as a filter that matches nothing, never drops it', async () => {
      roles(['librarian', SCHOOL_A]);
      prisma.library_fines.findMany.mockResolvedValue([]);
      prisma.library_reservations.findMany.mockResolvedValue([]);

      await service.findFines(TENANT, CALLER, {
        studentId: '',
        status: '' as never,
      });
      await service.findReservations(TENANT, CALLER, { studentId: '' });

      expect(prisma.library_fines.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ student_id: '', status: '' }),
        }),
      );
      expect(prisma.library_reservations.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ student_id: '' }),
        }),
      );
    });

    it('lists fines without optional filters', async () => {
      roles(['librarian', SCHOOL_A]);
      prisma.library_fines.findMany.mockResolvedValue([]);
      await service.findFines(TENANT, CALLER);
      expect(prisma.library_fines.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: TENANT,
            library_borrowings: { library_books: schoolScope(SCHOOL_A) },
          },
        }),
      );
    });
  });

  describe('expireReservations', () => {
    const NOW = new Date('2026-10-10T00:00:00.000Z');

    it('declares its catalogue entry: a closed, cron-authorised control-plane read', () => {
      expect(LIBRARY_EXPIRY_SWEEP).toMatchObject({
        catalogueClass: 'CONTROL_PLANE',
        operation: 'library.reservation.expire',
        authority: 'CRON_SECRET',
      });
    });

    it('discovers tenants with a lapsed hold (oldest first, bounded) and reads nothing else across tenants', async () => {
      prisma.library_reservations.groupBy.mockResolvedValue([]);
      await expect(service.expireReservations(NOW)).resolves.toBe(0);
      expect(prisma.library_reservations.groupBy).toHaveBeenCalledWith({
        by: ['tenant_id'],
        where: {
          organization_id: { not: null },
          target_kind: { not: null },
          status: 'active',
          expiry_date: { lte: NOW },
        },
        orderBy: { _min: { expiry_date: 'asc' } },
        take: LIBRARY_EXPIRY_SWEEP.maxTenantsPerRun,
      });
      expect(prisma.library_reservations.findMany).not.toHaveBeenCalled();
    });

    it.each([
      [undefined, 50],
      [500, 100],
      [0, 1],
      [7, 7],
    ])(
      'bounds one tenant batch (limit %s -> take %s) and names the tenant',
      async (limit, take) => {
        prisma.library_reservations.groupBy.mockResolvedValue([
          { tenant_id: TENANT },
          { tenant_id: OTHER_TENANT },
        ]);
        prisma.library_reservations.findMany.mockResolvedValue([]);
        await expect(service.expireReservations(NOW, limit)).resolves.toBe(0);
        for (const tenant_id of [TENANT, OTHER_TENANT]) {
          expect(prisma.library_reservations.findMany).toHaveBeenCalledWith({
            where: {
              tenant_id,
              organization_id: { not: null },
              target_kind: { not: null },
              status: 'active',
              expiry_date: { lte: NOW },
            },
            orderBy: { expiry_date: 'asc' },
            take,
          });
        }
      },
    );

    it('stops at the time budget and leaves the rest of the tenants to the next run', async () => {
      const clock = jest.spyOn(Date, 'now');
      clock.mockReturnValueOnce(1_000).mockReturnValue(1_000 + 46_000);
      prisma.library_reservations.groupBy.mockResolvedValue([
        { tenant_id: TENANT },
        { tenant_id: OTHER_TENANT },
      ]);
      prisma.library_reservations.findMany.mockResolvedValue([]);
      await service.expireReservations(NOW);
      // The first tenant is checked against the budget before it is started.
      expect(prisma.library_reservations.findMany).not.toHaveBeenCalled();
      clock.mockRestore();
    });
  });
});

describe('BPA-LIBRARY pending-migration fixtures', () => {
  it('[PENDING MIGRATION — NOT DEPLOYED: library_copies] [PENDING MIGRATION — NOT DEPLOYED: library_licences] [PENDING MIGRATION — NOT DEPLOYED: library_intents] every table this fixture models is a real Prisma model', () => {
    const models = Object.values(Prisma.ModelName) as string[];
    for (const name of [
      'library_copies',
      'library_licences',
      'library_intents',
    ])
      expect(models).toContain(name);
  });
});
