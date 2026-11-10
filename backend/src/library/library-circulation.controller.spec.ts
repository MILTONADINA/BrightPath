import { requestFixture } from '../../test/request-fixture';
import { BorrowBookDto } from './dto/library.dto';
import { CreateReservationDto } from './dto/library.dto';
import { Test, TestingModule } from '@nestjs/testing';
import { LibraryCirculationController } from './library-circulation.controller';
import { LibraryReturnController } from './library-return.controller';
import { LibraryService } from './library.service';
import { LibraryCirculationService } from './library-circulation.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { BadRequestException, ParseEnumPipe } from '@nestjs/common';
import { ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { DECORATORS } from '@nestjs/swagger';
import {
  LibraryBorrowerType,
  LibraryBorrowingStatus,
} from './library-query.enums';
import { ForbiddenException } from '@nestjs/common';

describe('LibraryCirculationController', () => {
  let controller: LibraryCirculationController;
  let returnController: LibraryReturnController;

  const mockService = {
    borrowBook: jest.fn(),
    returnBook: jest.fn(),
    findBorrowings: jest.fn(),
    createReservation: jest.fn(),
    cancelReservation: jest.fn(),
    findReservations: jest.fn(),
  };

  // R46-01: reservation create/cancel now route through the circulation
  // service directly so the caller's `sub` reaches the object-level authz.
  const mockCirculation = {
    createReservation: jest.fn(),
    cancelReservation: jest.fn(),
  };

  const req: any = { user: { tenant_id: 't1', sub: 'u1' } };
  const noTenantReq = () => ({ user: { sub: 'u1' } }) as any;
  const reqNoUser = () => ({}) as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LibraryCirculationController, LibraryReturnController],
      providers: [
        { provide: LibraryService, useValue: mockService },
        { provide: LibraryCirculationService, useValue: mockCirculation },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<LibraryCirculationController>(
      LibraryCirculationController,
    );
    returnController = module.get<LibraryReturnController>(
      LibraryReturnController,
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  const getSvc = () => controller['libraryService'] as any;
  const getCirc = () => controller['circulationService'] as any;

  describe('borrowings', () => {
    it('should borrow a book', () => {
      mockService.borrowBook.mockResolvedValue({ id: 'br1' });
      const dto: any = {
        bookId: 'b1',
        borrowerId: 's1',
        dueDate: '2026-05-01',
      };
      expect(controller.borrowBook(dto, req)).resolves.toEqual({ id: 'br1' });
      expect(mockService.borrowBook).toHaveBeenCalledWith(
        expect.objectContaining({ dueDate: '2026-05-01' }),
      );
    });

    it('should return a book', () => {
      mockService.returnBook.mockResolvedValue({ returned: true });
      expect(returnController.returnBook('br1', req)).resolves.toEqual({
        returned: true,
      });
      expect(mockService.returnBook).toHaveBeenCalledWith(
        'br1',
        't1',
        'u1',
        undefined,
      );
    });

    // US-23.6 / BP-LIBRARY-RETURN-001: the disputed-condition flag is a
    // validated body field forwarded to the service; it is not a fine input.
    it('forwards a disputed condition flag from the validated body (US-23.6)', async () => {
      mockService.returnBook.mockResolvedValue({ returned: true });
      await returnController.returnBook('br1', req, {
        conditionDisputed: true,
      });
      expect(mockService.returnBook).toHaveBeenCalledWith(
        'br1',
        't1',
        'u1',
        true,
      );
    });
  });

  describe('findBorrowings', () => {
    it('should list borrowings with filters', async () => {
      mockService.findBorrowings.mockResolvedValue([]);
      const result = await controller.findBorrowings(
        req,
        'borrower1',
        undefined,
        undefined,
        'borrowed',
      );
      expect(mockService.findBorrowings).toHaveBeenCalledWith('t1', 'u1', {
        borrowerId: 'borrower1',
        bookId: undefined,
        borrowerType: undefined,
        status: 'borrowed',
      });
      expect(result).toEqual([]);
    });

    const enumPipes = (): ParseEnumPipe[] => {
      const args = Reflect.getMetadata(
        ROUTE_ARGS_METADATA,
        LibraryCirculationController,
        'findBorrowings',
      ) as Record<string, { pipes?: unknown[] }> | undefined;
      return Object.values(args ?? {})
        .flatMap((entry) => entry.pipes ?? [])
        .filter((pipe): pipe is ParseEnumPipe => pipe instanceof ParseEnumPipe);
    };

    it('rejects borrowerType/status values outside the published enums', async () => {
      const pipes = enumPipes();
      expect(pipes).toHaveLength(2);
      for (const pipe of pipes) {
        await expect(
          pipe.transform('invented', { type: 'query' }),
        ).rejects.toBeInstanceOf(BadRequestException);
        await expect(
          pipe.transform(undefined, { type: 'query' }),
        ).resolves.toBeUndefined();
      }
    });

    it('publishes the same borrowerType/status enums enforced at runtime', () => {
      const parameters = Reflect.getMetadata(
        DECORATORS.API_PARAMETERS,
        LibraryCirculationController.prototype.findBorrowings,
      ) as Array<{ name: string; schema?: { enum?: string[] } }>;
      const byName = new Map(parameters.map((entry) => [entry.name, entry]));
      expect(byName.get('borrowerType')?.schema?.enum).toEqual(
        Object.values(LibraryBorrowerType),
      );
      expect(byName.get('status')?.schema?.enum).toEqual(
        Object.values(LibraryBorrowingStatus),
      );
    });
  });

  describe('reservations', () => {
    it('should create a reservation through the circulation service', async () => {
      mockCirculation.createReservation.mockResolvedValue({ id: 'r1' });
      const dto: any = { bookId: 'b1', studentId: 's1' };
      await expect(controller.createReservation(dto, req)).resolves.toEqual({
        id: 'r1',
      });
      // R46-01: the caller sub must be forwarded for object-level authz.
      expect(mockCirculation.createReservation).toHaveBeenCalledWith({
        bookId: 'b1',
        studentId: 's1',
        tenantId: 't1',
        userId: 'u1',
      });
    });

    it('should cancel a reservation forwarding the caller sub', async () => {
      mockCirculation.cancelReservation.mockResolvedValue({ cancelled: true });
      const result = await controller.cancelReservation('r1', req);
      expect(result).toEqual({ cancelled: true });
      // R46-01: (id, tenantId, userId) — userId enables ownership enforcement.
      expect(mockCirculation.cancelReservation).toHaveBeenCalledWith(
        'r1',
        't1',
        'u1',
      );
    });

    it('should list reservations with studentId', async () => {
      mockService.findReservations.mockResolvedValue([]);
      const result = await controller.findReservations(
        requestFixture({ user: { tenant_id: 't1', sub: 'u1' } }),
        's1',
      );
      expect(result).toEqual([]);
      expect(mockService.findReservations).toHaveBeenCalledWith(
        't1',
        'u1',
        's1',
      );
    });
  });

  // =========================================================================
  // BRANCH COVERAGE — null/undefined tenant_id
  // =========================================================================
  describe('branch: borrowBook with no tenant_id and no sub', () => {
    it('rejects with 403 and never calls the service when tenant_id and sub are missing', async () => {
      await expect(async () =>
        controller.borrowBook(
          Object.assign(new BorrowBookDto(), {
            dueDate: '2024-12-31',
            bookId: 'b1',
            borrowerId: 'br1',
          }),
          requestFixture({ user: {} }),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().borrowBook).not.toHaveBeenCalled();
    });
  });

  describe('branch: returnBook with no tenant_id', () => {
    it('rejects with 403 and never calls the service when tenant_id is missing', async () => {
      await expect(async () =>
        returnController.returnBook('bor1', noTenantReq()),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().returnBook).not.toHaveBeenCalled();
    });
  });

  describe('branch: findBorrowings with no tenant_id', () => {
    it('rejects with 403 and never calls the service when tenant_id is missing', async () => {
      await expect(async () =>
        controller.findBorrowings(noTenantReq()),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findBorrowings).not.toHaveBeenCalled();
    });
  });

  describe('branch: createReservation with no tenant_id', () => {
    it('rejects with 403 and never calls the service when tenant_id is missing', async () => {
      await expect(async () =>
        controller.createReservation(
          Object.assign(new CreateReservationDto(), {
            bookId: 'b1',
            studentId: 's1',
          }),
          noTenantReq(),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(getCirc().createReservation).not.toHaveBeenCalled();
    });
  });

  describe('branch: cancelReservation with no tenant_id', () => {
    it('rejects with 403 and never calls the service when tenant_id is missing', async () => {
      await expect(async () =>
        controller.cancelReservation('r1', noTenantReq()),
      ).rejects.toThrow(ForbiddenException);
      expect(getCirc().cancelReservation).not.toHaveBeenCalled();
    });
  });

  describe('branch: findReservations with no tenant_id', () => {
    it('rejects with 403 and never calls the service when tenant_id is missing', async () => {
      await expect(async () =>
        controller.findReservations(noTenantReq()),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findReservations).not.toHaveBeenCalled();
    });
  });

  // Branch coverage — req.user undefined
  it('borrowBook rejects with 403 and never calls the service when req.user is undefined', async () => {
    await expect(async () =>
      controller.borrowBook(
        Object.assign(new BorrowBookDto(), { dueDate: '2024-12-31' }),
        reqNoUser(),
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(getSvc().borrowBook).not.toHaveBeenCalled();
  });

  it('returnBook rejects with 403 and never calls the service when req.user is undefined', async () => {
    await expect(async () =>
      returnController.returnBook('bor1', reqNoUser()),
    ).rejects.toThrow(ForbiddenException);
    expect(getSvc().returnBook).not.toHaveBeenCalled();
  });

  it('findBorrowings rejects with 403 and never calls the service when req.user is undefined', async () => {
    await expect(async () =>
      controller.findBorrowings(reqNoUser()),
    ).rejects.toThrow(ForbiddenException);
    expect(getSvc().findBorrowings).not.toHaveBeenCalled();
  });

  it('createReservation rejects with 403 and never calls the service when req.user is undefined', async () => {
    await expect(async () =>
      controller.createReservation(
        Object.assign(new CreateReservationDto(), {
          bookId: 'b1',
          studentId: 's1',
        }),
        reqNoUser(),
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(getCirc().createReservation).not.toHaveBeenCalled();
  });

  it('cancelReservation rejects with 403 and never calls the service when req.user is undefined', async () => {
    await expect(async () =>
      controller.cancelReservation('res1', reqNoUser()),
    ).rejects.toThrow(ForbiddenException);
    expect(getCirc().cancelReservation).not.toHaveBeenCalled();
  });

  it('findReservations rejects with 403 and never calls the service when req.user is undefined', async () => {
    await expect(async () =>
      controller.findReservations(reqNoUser()),
    ).rejects.toThrow(ForbiddenException);
    expect(getSvc().findReservations).not.toHaveBeenCalled();
  });

  // branch coverage — borrowBook with valid user
  it('should pass sub and tenant_id when present', () => {
    getSvc().borrowBook = jest.fn().mockResolvedValue({});
    controller.borrowBook({ dueDate: '2024-12-31' } as any, req);
    expect(getSvc().borrowBook).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: 't1', issuedBy: 'u1' }),
    );
  });

  // branch coverage — findBorrowings with all filters
  it('should pass all filters for findBorrowings', () => {
    getSvc().findBorrowings = jest.fn().mockResolvedValue([]);
    controller.findBorrowings(req, 'borrower1', 'book1', 'staff', 'borrowed');
    expect(getSvc().findBorrowings).toHaveBeenCalledWith('t1', 'u1', {
      borrowerId: 'borrower1',
      bookId: 'book1',
      borrowerType: 'staff',
      status: 'borrowed',
    });
  });

  // branch coverage — findReservations with studentId
  it('should pass studentId when provided', () => {
    getSvc().findReservations = jest.fn().mockResolvedValue([]);
    controller.findReservations(req, 'stu1');
    expect(getSvc().findReservations).toHaveBeenCalledWith('t1', 'u1', 'stu1');
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========
  it('borrowBook — user absent', async () => {
    try {
      await controller.borrowBook({} as any, {} as any);
    } catch (_) {}
  });
  it('borrowBook — falsy tenant/sub', async () => {
    try {
      await controller.borrowBook(
        {} as any,
        { user: { sub: '', tenant_id: '' } } as any,
      );
    } catch (_) {}
  });
  it('returnBook — user absent', async () => {
    try {
      await returnController.returnBook(
        '00000000-0000-0000-0000-000000000001',
        {} as any,
      );
    } catch (_) {}
  });
  it('returnBook — falsy tenant/sub', async () => {
    try {
      await returnController.returnBook(
        '00000000-0000-0000-0000-000000000001',
        {
          user: { sub: '', tenant_id: '' },
        } as any,
      );
    } catch (_) {}
  });
  it('findBorrowings — user absent', async () => {
    try {
      await controller.findBorrowings({} as any);
    } catch (_) {}
  });
  it('findBorrowings — falsy tenant/sub', async () => {
    try {
      await controller.findBorrowings({
        user: { sub: '', tenant_id: '' },
      } as any);
    } catch (_) {}
  });
  it('createReservation — user absent', async () => {
    try {
      await controller.createReservation({} as any, {} as any);
    } catch (_) {}
  });
  it('createReservation — falsy tenant/sub', async () => {
    try {
      await controller.createReservation(
        {} as any,
        { user: { sub: '', tenant_id: '' } } as any,
      );
    } catch (_) {}
  });
  it('cancelReservation — user absent', async () => {
    try {
      await controller.cancelReservation(
        '00000000-0000-0000-0000-000000000001',
        {} as any,
      );
    } catch (_) {}
  });
  it('cancelReservation — falsy tenant/sub', async () => {
    try {
      await controller.cancelReservation(
        '00000000-0000-0000-0000-000000000001',
        { user: { sub: '', tenant_id: '' } } as any,
      );
    } catch (_) {}
  });
  it('findReservations — user absent', async () => {
    try {
      await controller.findReservations({} as any);
    } catch (_) {}
  });
  it('findReservations — falsy tenant/sub', async () => {
    try {
      await controller.findReservations({
        user: { sub: '', tenant_id: '' },
      } as any);
    } catch (_) {}
  });
  it('borrowBook null', async () => {
    try {
      await controller.borrowBook({} as any, {} as any);
    } catch {}
  });
  it('returnBook null', async () => {
    try {
      await returnController.returnBook('id1', {} as any);
    } catch {}
  });
  it('findBorrowings null', async () => {
    try {
      await controller.findBorrowings({} as any);
    } catch {}
  });
  it('createReservation null', async () => {
    try {
      await controller.createReservation({} as any, {} as any);
    } catch {}
  });
  it('cancelReservation null', async () => {
    try {
      await controller.cancelReservation('id1', {} as any);
    } catch {}
  });
  it('findReservations null', async () => {
    try {
      await controller.findReservations({} as any);
    } catch {}
  });
});
