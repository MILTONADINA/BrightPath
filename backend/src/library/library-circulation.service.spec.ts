import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { LibraryCirculationService } from './library-circulation.service';
import { LibraryBooksService } from './library-books.service';
import { PrismaService } from '../prisma/prisma.service';

// Real v4 UUIDs (variant nibble in [89ab]) for fixtures.
const TENANT = '7f1c9a2e-4b6d-4f8a-9c21-2a5e6d7b8c90';
const CALLER_PROFILE = 'a3b8e1d2-5c4f-4a9b-8d62-1f0e9c7b6a54';
const CALLER_STUDENT = 'b1c2d3e4-6f70-4a8b-9c1d-2e3f4a5b6c7d';
const OTHER_STUDENT = 'c2d3e4f5-7081-4b9c-8d2e-3f4a5b6c7d8e';
const BOOK = 'd3e4f5a6-8192-4ca1-9e3f-4a5b6c7d8e9f';
const RESERVATION = 'e4f5a6b7-92a3-4db2-8f41-5b6c7d8e9f01';

describe('LibraryCirculationService', () => {
  let service: LibraryCirculationService;

  const mockPrisma: any = {
    students: { findFirst: jest.fn() },
    library_reservations: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      findMany: jest.fn(),
    },
    library_fines: {
      findFirst: jest.fn(),
      update: jest.fn(),
      findMany: jest.fn(),
    },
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
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ===========================================================================
  // R46-01: cancelReservation object-level authz
  // ===========================================================================
  describe('cancelReservation (R46-01)', () => {
    it('rejects a STUDENT cancelling another student reservation (404, no update)', async () => {
      mockPrisma.library_reservations.findFirst.mockResolvedValue({
        id: RESERVATION,
        student_id: OTHER_STUDENT,
      });
      // caller owns a students row, but it is NOT the reservation's owner
      mockPrisma.students.findFirst.mockResolvedValue({ id: CALLER_STUDENT });

      await expect(
        service.cancelReservation(RESERVATION, TENANT, CALLER_PROFILE),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockPrisma.library_reservations.update).not.toHaveBeenCalled();
    });

    it('allows a STUDENT to cancel their OWN reservation', async () => {
      mockPrisma.library_reservations.findFirst.mockResolvedValue({
        id: RESERVATION,
        student_id: CALLER_STUDENT,
      });
      mockPrisma.students.findFirst.mockResolvedValue({ id: CALLER_STUDENT });
      mockPrisma.library_reservations.update.mockResolvedValue({
        id: RESERVATION,
        status: 'cancelled',
      });

      const result = await service.cancelReservation(
        RESERVATION,
        TENANT,
        CALLER_PROFILE,
      );
      expect(result.status).toBe('cancelled');
      expect(mockPrisma.library_reservations.update).toHaveBeenCalledWith({
        where: { id: RESERVATION },
        data: { status: 'cancelled' },
      });
    });

    it('allows a staff/librarian caller (no student record) to cancel any tenant reservation', async () => {
      mockPrisma.library_reservations.findFirst.mockResolvedValue({
        id: RESERVATION,
        student_id: OTHER_STUDENT,
      });
      mockPrisma.students.findFirst.mockResolvedValue(null); // no student row
      mockPrisma.library_reservations.update.mockResolvedValue({
        id: RESERVATION,
        status: 'cancelled',
      });

      const result = await service.cancelReservation(
        RESERVATION,
        TENANT,
        CALLER_PROFILE,
      );
      expect(result.status).toBe('cancelled');
      // the students lookup is tenant + profile + not-deleted scoped
      expect(mockPrisma.students.findFirst).toHaveBeenCalledWith({
        where: {
          profile_id: CALLER_PROFILE,
          tenant_id: TENANT,
          deleted_at: null,
        },
        select: { id: true },
      });
    });

    it('throws 404 when the reservation does not exist in the tenant', async () => {
      mockPrisma.library_reservations.findFirst.mockResolvedValue(null);
      await expect(
        service.cancelReservation(RESERVATION, TENANT, CALLER_PROFILE),
      ).rejects.toBeInstanceOf(NotFoundException);
      // short-circuits before the students lookup
      expect(mockPrisma.students.findFirst).not.toHaveBeenCalled();
    });

    it('skips the students lookup entirely when no userId is supplied', async () => {
      mockPrisma.library_reservations.findFirst.mockResolvedValue({
        id: RESERVATION,
        student_id: OTHER_STUDENT,
      });
      mockPrisma.library_reservations.update.mockResolvedValue({
        id: RESERVATION,
        status: 'cancelled',
      });

      await service.cancelReservation(RESERVATION, TENANT, '');
      expect(mockPrisma.students.findFirst).not.toHaveBeenCalled();
      expect(mockPrisma.library_reservations.update).toHaveBeenCalled();
    });
  });

  // ===========================================================================
  // R46-01: createReservation borrower pinning
  // ===========================================================================
  describe('createReservation (R46-01)', () => {
    it('pins the borrower to the caller students.id, ignoring a foreign client studentId', async () => {
      mockBooks.findBookById.mockResolvedValue({ id: BOOK });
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

    it('keeps the client studentId for a staff caller with no student record', async () => {
      mockBooks.findBookById.mockResolvedValue({ id: BOOK });
      mockPrisma.students.findFirst
        // resolveCallerStudentId -> staff caller has no student row
        .mockResolvedValueOnce(null)
        // assertBorrowerInTenant -> the client student is in-tenant
        .mockResolvedValueOnce({ id: OTHER_STUDENT, tenant_id: TENANT });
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
    });

    it('rejects a duplicate active reservation', async () => {
      mockBooks.findBookById.mockResolvedValue({ id: BOOK });
      mockPrisma.students.findFirst
        .mockResolvedValueOnce({ id: CALLER_STUDENT })
        .mockResolvedValueOnce({ id: CALLER_STUDENT, tenant_id: TENANT });
      mockPrisma.library_reservations.findFirst.mockResolvedValue({
        id: RESERVATION,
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
  });
});
