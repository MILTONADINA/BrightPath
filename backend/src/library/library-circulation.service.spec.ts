import { Test, TestingModule } from '@nestjs/testing';
import {
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { LibraryCirculationService } from './library-circulation.service';
import { LibraryBooksService } from './library-books.service';
import { PrismaService } from '../prisma/prisma.service';

// Real v4 UUIDs (variant nibble in [89ab]) for fixtures.
const TENANT = '7f1c9a2e-4b6d-4f8a-9c21-2a5e6d7b8c90';
const CALLER_PROFILE = 'a3b8e1d2-5c4f-4a9b-8d62-1f0e9c7b6a54';
const CALLER_STUDENT = 'b1c2d3e4-6f70-4a8b-9c1d-2e3f4a5b6c7d';
const OTHER_STUDENT = 'c2d3e4f5-7081-4b9c-8d2e-3f4a5b6c7d8e';
const BOOK = 'd3e4f5a6-8192-4ca1-9e3f-4a5b6c7d8e9f';
const ORGANIZATION = 'f5a6b7c8-a3b4-4ec3-9051-6c7d8e9f0a12';
const RESERVATION = 'e4f5a6b7-92a3-4db2-8f41-5b6c7d8e9f01';

describe('LibraryCirculationService', () => {
  let service: LibraryCirculationService;

  const mockPrisma: any = {
    students: { findFirst: jest.fn() },
    // R46-01 (fail-closed): privilege is now derived from public.user_roles,
    // the same table RolesGuard trusts — NOT from the existence of a students
    // row. Every reservation test therefore declares the caller's role.
    user_roles: { findMany: jest.fn() },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    library_reservations: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      findMany: jest.fn(),
    },
    library_fines: {
      findFirst: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      findMany: jest.fn(),
    },
    library_borrowings: {
      updateMany: jest.fn(),
    },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
    $queryRaw: jest.fn().mockResolvedValue([{ is_active: true }]),
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    // The reservation upsert helper runs find+create inside a $transaction;
    // the mock invokes the callback with the same client surface.
    $transaction: jest.fn((fn: any) => fn(mockPrisma)),
  };

  const mockBooks = {
    findBookById: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LibraryCirculationService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: LibraryBooksService, useValue: mockBooks },
      ],
    }).compile();

    service = module.get<LibraryCirculationService>(LibraryCirculationService);
    // Default caller = staff librarian; student tests override explicitly.
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'librarian', organization_id: null },
    ]);
  });

  /** Declare the caller's tenant roles for the fail-closed authz resolver. */
  const callerRoles = (...roles: string[]) =>
    mockPrisma.user_roles.findMany.mockResolvedValue(
      roles.map((role) => ({ role, organization_id: null })),
    );

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ===========================================================================
  // R46-01: cancelReservation object-level authz
  // ===========================================================================
  describe('cancelReservation (R46-01)', () => {
    it('rejects a STUDENT cancelling another student reservation (404, no update)', async () => {
      callerRoles('student');
      mockPrisma.library_reservations.findFirst.mockResolvedValue({
        id: RESERVATION,
        student_id: OTHER_STUDENT,
        library_books: { organization_id: ORGANIZATION },
      });
      // caller owns a students row, but it is NOT the reservation's owner
      mockPrisma.students.findFirst.mockResolvedValue({ id: CALLER_STUDENT });

      await expect(
        service.cancelReservation(RESERVATION, TENANT, CALLER_PROFILE),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockPrisma.library_reservations.updateMany).not.toHaveBeenCalled();
    });

    it('allows a STUDENT to cancel their OWN reservation', async () => {
      callerRoles('student');
      mockPrisma.library_reservations.findFirst.mockResolvedValue({
        id: RESERVATION,
        student_id: CALLER_STUDENT,
        book_id: BOOK,
        library_books: { organization_id: ORGANIZATION },
      });
      mockPrisma.students.findFirst.mockResolvedValue({ id: CALLER_STUDENT });
      mockPrisma.library_reservations.updateMany.mockResolvedValue({
        count: 1,
      });

      const result = await service.cancelReservation(
        RESERVATION,
        TENANT,
        CALLER_PROFILE,
      );
      expect(result.status).toBe('cancelled');
      expect(mockPrisma.library_reservations.updateMany).toHaveBeenCalledWith({
        where: expect.objectContaining({
          id: RESERVATION,
          tenant_id: TENANT,
          book_id: BOOK,
        }),
        data: { status: 'cancelled' },
      });
    });

    // CONTRACT UPDATED (fail-closed): staff privilege is now proven by the
    // LIBRARIAN role, not by the ABSENCE of a students row. The old assertion
    // ("students lookup is profile+tenant+not-deleted scoped") encoded the
    // buggy inference and is replaced by a role-scoped assertion — a staff
    // caller no longer performs a students lookup at all.
    it('allows a staff/librarian caller to cancel any tenant reservation', async () => {
      callerRoles('librarian');
      mockPrisma.library_reservations.findFirst.mockResolvedValue({
        id: RESERVATION,
        student_id: OTHER_STUDENT,
        book_id: BOOK,
        library_books: { organization_id: ORGANIZATION },
      });
      mockPrisma.library_reservations.updateMany.mockResolvedValue({
        count: 1,
      });

      const result = await service.cancelReservation(
        RESERVATION,
        TENANT,
        CALLER_PROFILE,
      );
      expect(result.status).toBe('cancelled');
      // privilege came from the tenant-scoped role lookup...
      expect(mockPrisma.user_roles.findMany).toHaveBeenCalledWith({
        where: { user_id: CALLER_PROFILE, tenant_id: TENANT },
        select: { role: true, organization_id: true },
        distinct: ['role', 'organization_id'],
      });
      // ...and staff are never pinned to a students row
      expect(mockPrisma.students.findFirst).not.toHaveBeenCalled();
    });

    it('allows ADMIN and TEACHER callers (staff tier) to cancel any tenant reservation', async () => {
      for (const role of ['admin', 'school_admin', 'teacher']) {
        jest.clearAllMocks();
        callerRoles(role);
        mockPrisma.library_reservations.findFirst.mockResolvedValue({
          id: RESERVATION,
          student_id: OTHER_STUDENT,
          book_id: BOOK,
          library_books: { organization_id: ORGANIZATION },
        });
        mockPrisma.library_reservations.updateMany.mockResolvedValue({
          count: 1,
        });
        await expect(
          service.cancelReservation(RESERVATION, TENANT, CALLER_PROFILE),
        ).resolves.toEqual(
          expect.objectContaining({ id: RESERVATION, status: 'cancelled' }),
        );
      }
    });

    it('treats a dual-role student+teacher caller as staff (not pinned)', async () => {
      callerRoles('student', 'teacher');
      mockPrisma.library_reservations.findFirst.mockResolvedValue({
        id: RESERVATION,
        student_id: OTHER_STUDENT,
        book_id: BOOK,
        library_books: { organization_id: ORGANIZATION },
      });
      mockPrisma.library_reservations.updateMany.mockResolvedValue({
        count: 1,
      });

      await expect(
        service.cancelReservation(RESERVATION, TENANT, CALLER_PROFILE),
      ).resolves.toEqual(
        expect.objectContaining({ id: RESERVATION, status: 'cancelled' }),
      );
      expect(mockPrisma.students.findFirst).not.toHaveBeenCalled();
    });

    it('throws 404 when the reservation does not exist in the tenant', async () => {
      callerRoles('librarian');
      mockPrisma.library_reservations.findFirst.mockResolvedValue(null);
      await expect(
        service.cancelReservation(RESERVATION, TENANT, CALLER_PROFILE),
      ).rejects.toBeInstanceOf(NotFoundException);
      // short-circuits before the students lookup
      expect(mockPrisma.students.findFirst).not.toHaveBeenCalled();
    });

    // =========================================================================
    // THE FIX: fail-closed when the caller's student identity cannot resolve.
    // Previously resolveCallerStudentId() returned null for these callers,
    // which the ownership check read as "privileged" — a STUDENT-role JWT could
    // cancel ANY classmate's reservation in the tenant.
    // =========================================================================
    it('DENIES a STUDENT-role caller whose students row is missing/soft-deleted (403, no update)', async () => {
      callerRoles('student');
      mockPrisma.students.findFirst.mockResolvedValue(null); // deleted_at set / never linked
      mockPrisma.library_reservations.findFirst.mockResolvedValue({
        id: RESERVATION,
        student_id: OTHER_STUDENT,
        library_books: { organization_id: ORGANIZATION },
      });

      await expect(
        service.cancelReservation(RESERVATION, TENANT, CALLER_PROFILE),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.library_reservations.updateMany).not.toHaveBeenCalled();
      // The row read is already restricted to the actor's organization scope;
      // end-user identity is then proven inside the target book's school.
      expect(mockPrisma.library_reservations.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ tenant_id: TENANT }),
        }),
      );
    });

    it('DENIES a PARENT-tier caller with no students row (403, no update)', async () => {
      callerRoles('parent');
      mockPrisma.students.findFirst.mockResolvedValue(null);

      await expect(
        service.cancelReservation(RESERVATION, TENANT, CALLER_PROFILE),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.library_reservations.updateMany).not.toHaveBeenCalled();
    });

    // CONTRACT UPDATED (fail-closed): the old test asserted an empty userId
    // "skips the students lookup" and CANCELLED the reservation. An
    // unresolvable caller identity must now DENY.
    it('DENIES when no userId is supplied (403, no lookup, no update)', async () => {
      await expect(
        service.cancelReservation(RESERVATION, TENANT, ''),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.user_roles.findMany).not.toHaveBeenCalled();
      expect(mockPrisma.students.findFirst).not.toHaveBeenCalled();
      expect(mockPrisma.library_reservations.updateMany).not.toHaveBeenCalled();
    });

    it('DENIES when the caller holds no role in the tenant (403, no update)', async () => {
      mockPrisma.user_roles.findMany.mockResolvedValue([]);
      await expect(
        service.cancelReservation(RESERVATION, TENANT, CALLER_PROFILE),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.library_reservations.updateMany).not.toHaveBeenCalled();
    });
  });

  // ===========================================================================
  // R46-01: createReservation borrower pinning
  // ===========================================================================
  describe('createReservation (R46-01)', () => {
    it('rejects a retired title before creating an unfulfillable hold', async () => {
      mockBooks.findBookById.mockResolvedValue({
        id: BOOK,
        is_active: false,
      });

      await expect(
        service.createReservation({
          bookId: BOOK,
          studentId: CALLER_STUDENT,
          tenantId: TENANT,
          userId: CALLER_PROFILE,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(mockPrisma.library_reservations.create).not.toHaveBeenCalled();
    });

    it('pins the borrower to the caller students.id, ignoring a foreign client studentId', async () => {
      callerRoles('student');
      mockBooks.findBookById.mockResolvedValue({
        id: BOOK,
        organization_id: ORGANIZATION,
      });
      mockPrisma.students.findFirst
        // resolveCallerStudentId -> caller's own students row
        .mockResolvedValueOnce({ id: CALLER_STUDENT })
        // assertBorrowerInTenant -> the pinned student is in-tenant
        .mockResolvedValueOnce({ id: CALLER_STUDENT, tenant_id: TENANT });
      mockPrisma.library_reservations.findFirst.mockResolvedValue(null);
      mockPrisma.library_reservations.create.mockResolvedValue({
        id: RESERVATION,
      });

      await service.createReservation({
        bookId: BOOK,
        studentId: OTHER_STUDENT, // attacker-supplied foreign id
        tenantId: TENANT,
        userId: CALLER_PROFILE,
      });

      // the duplicate check and create both use the CALLER's student id
      expect(mockPrisma.library_reservations.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ student_id: CALLER_STUDENT }),
        }),
      );
      expect(mockPrisma.library_reservations.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ student_id: CALLER_STUDENT }),
        }),
      );
    });

    // CONTRACT UPDATED: a staff caller is identified by ROLE, so the service no
    // longer performs (or needs) a caller students lookup — the only students
    // read left on this path is assertBorrowerInTenant.
    it('keeps the client studentId for a staff (librarian) caller', async () => {
      callerRoles('librarian');
      mockBooks.findBookById.mockResolvedValue({
        id: BOOK,
        organization_id: ORGANIZATION,
      });
      // assertBorrowerInTenant -> the client student is in-tenant
      mockPrisma.students.findFirst.mockResolvedValue({
        id: OTHER_STUDENT,
        tenant_id: TENANT,
      });
      mockPrisma.library_reservations.findFirst.mockResolvedValue(null);
      mockPrisma.library_reservations.create.mockResolvedValue({
        id: RESERVATION,
      });

      await service.createReservation({
        bookId: BOOK,
        studentId: OTHER_STUDENT,
        tenantId: TENANT,
        userId: CALLER_PROFILE,
      });

      expect(mockPrisma.library_reservations.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ student_id: OTHER_STUDENT }),
        }),
      );
      expect(mockPrisma.students.findFirst).toHaveBeenCalledTimes(1);
    });

    // =========================================================================
    // THE FIX (create side): a STUDENT-role caller with no resolvable students
    // row previously fell through to the privileged branch and could create a
    // reservation in ANY classmate's name via the client-supplied studentId.
    // =========================================================================
    it('DENIES a STUDENT-role caller whose students row is missing/soft-deleted (403, no create)', async () => {
      callerRoles('student');
      mockBooks.findBookById.mockResolvedValue({
        id: BOOK,
        organization_id: ORGANIZATION,
      });
      mockPrisma.students.findFirst.mockResolvedValue(null);

      await expect(
        service.createReservation({
          bookId: BOOK,
          studentId: OTHER_STUDENT, // attacker-supplied classmate id
          tenantId: TENANT,
          userId: CALLER_PROFILE,
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.library_reservations.create).not.toHaveBeenCalled();
    });

    it('DENIES a caller with no role in the tenant (403, no create)', async () => {
      mockPrisma.user_roles.findMany.mockResolvedValue([]);
      mockBooks.findBookById.mockResolvedValue({
        id: BOOK,
        organization_id: ORGANIZATION,
      });

      await expect(
        service.createReservation({
          bookId: BOOK,
          studentId: OTHER_STUDENT,
          tenantId: TENANT,
          userId: CALLER_PROFILE,
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.library_reservations.create).not.toHaveBeenCalled();
    });

    it('DENIES when the tenant context is missing (403, no create)', async () => {
      mockBooks.findBookById.mockResolvedValue({
        id: BOOK,
        organization_id: ORGANIZATION,
      });
      await expect(
        service.createReservation({
          bookId: BOOK,
          studentId: OTHER_STUDENT,
          tenantId: '',
          userId: CALLER_PROFILE,
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.user_roles.findMany).not.toHaveBeenCalled();
      expect(mockPrisma.library_reservations.create).not.toHaveBeenCalled();
    });

    it('returns the existing active reservation idempotently (no duplicate insert)', async () => {
      callerRoles('student');
      mockBooks.findBookById.mockResolvedValue({
        id: BOOK,
        organization_id: ORGANIZATION,
      });
      mockPrisma.students.findFirst
        .mockResolvedValueOnce({ id: CALLER_STUDENT })
        .mockResolvedValueOnce({ id: CALLER_STUDENT, tenant_id: TENANT });
      // R86: an active reservation already exists -> return it, never create.
      mockPrisma.library_reservations.findFirst.mockResolvedValue({
        id: RESERVATION,
        status: 'active',
      });

      const result = await service.createReservation({
        bookId: BOOK,
        studentId: CALLER_STUDENT,
        tenantId: TENANT,
        userId: CALLER_PROFILE,
      });

      expect(result).toEqual({ id: RESERVATION, status: 'active' });
      expect(mockPrisma.library_reservations.create).not.toHaveBeenCalled();
    });

    it('on a concurrent-insert race (P2002) returns the row created by the racing tx', async () => {
      callerRoles('student');
      mockBooks.findBookById.mockResolvedValue({
        id: BOOK,
        organization_id: ORGANIZATION,
      });
      mockPrisma.students.findFirst
        .mockResolvedValueOnce({ id: CALLER_STUDENT })
        .mockResolvedValueOnce({ id: CALLER_STUDENT, tenant_id: TENANT });
      // Inside the tx: pre-check misses, so create() runs and loses the race.
      mockPrisma.library_reservations.findFirst
        .mockResolvedValueOnce(null) // in-tx dedup miss
        .mockResolvedValueOnce({ id: RESERVATION, status: 'active' }); // post-catch re-read
      mockPrisma.library_reservations.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('dup', {
          code: 'P2002',
          clientVersion: 'test',
        }),
      );

      const result = await service.createReservation({
        bookId: BOOK,
        studentId: CALLER_STUDENT,
        tenantId: TENANT,
        userId: CALLER_PROFILE,
      });

      expect(result).toEqual({ id: RESERVATION, status: 'active' });
    });
  });

  // ===========================================================================
  // F23 FR-021 (supersedes the R86 payFine / waiveFine status-guard cases):
  // `POST /library/fines/:id/pay` and `/waive` are removed with their service
  // methods. Payment is recorded only through the finance ledger and a waiver
  // is only an appeal decision (`library.fine.decide-appeal`), so no
  // circulation-service call can mark a fine paid or waived - neither a
  // double-pay nor a re-waive of collected revenue is reachable here.
  // ===========================================================================
  describe('fine settlement is not a circulation write (FR-021)', () => {
    it('exposes no pay or waive method', () => {
      const methods = Object.getOwnPropertyNames(
        Object.getPrototypeOf(service),
      );
      expect(methods).not.toContain('payFine');
      expect(methods).not.toContain('waiveFine');
      expect(methods.filter((m) => /pay|waive/i.test(m))).toEqual([]);
    });
  });
});
