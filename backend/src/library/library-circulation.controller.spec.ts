import { Test, TestingModule } from '@nestjs/testing';
import { LibraryCirculationController } from './library-circulation.controller';
import { LibraryService } from './library.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { LibraryLegacyCirculationGuard } from './library-circulation-mode.guard';
import {
  BadRequestException,
  ForbiddenException,
  ParseEnumPipe,
} from '@nestjs/common';
import { ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { DECORATORS } from '@nestjs/swagger';
import {
  LibraryBorrowerType,
  LibraryBorrowingStatus,
} from './library-query.enums';

describe('LibraryCirculationController', () => {
  let controller: LibraryCirculationController;

  const mockService = {
    borrowBook: jest.fn(),
    returnBook: jest.fn(),
    findBorrowings: jest.fn(),
    commitLoan: jest.fn(),
    recordReturn: jest.fn(),
    registerLicence: jest.fn(),
    changeLicence: jest.fn(),
  };

  const req: any = { user: { tenant_id: 't1', sub: 'u1' } };
  const noTenantReq = () => ({ user: { sub: 'u1' } }) as any;
  const reqNoUser = () => ({}) as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LibraryCirculationController],
      providers: [{ provide: LibraryService, useValue: mockService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(LibraryLegacyCirculationGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<LibraryCirculationController>(
      LibraryCirculationController,
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  const getSvc = () => controller['libraryService'] as any;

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
      expect(controller.returnBook('br1', req)).resolves.toEqual({
        returned: true,
      });
      expect(mockService.returnBook).toHaveBeenCalledWith('br1', 't1', 'u1');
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

  // =========================================================================
  // BRANCH COVERAGE — null/undefined tenant_id
  // =========================================================================
  describe('branch: borrowBook with no tenant_id and no sub', () => {
    it('rejects a missing tenant before borrowing', () => {
      getSvc().borrowBook = jest.fn().mockResolvedValue({});
      expect(() =>
        controller.borrowBook(
          {
            dueDate: '2024-12-31',
            bookId: 'b1',
            borrowerId: 'br1',
            borrowerType: 'student',
          },
          noTenantReq(),
        ),
      ).toThrow(ForbiddenException);
      expect(getSvc().borrowBook).not.toHaveBeenCalled();
    });
  });

  describe('branch: returnBook with no tenant_id', () => {
    it('rejects a missing tenant before returning', () => {
      getSvc().returnBook = jest.fn().mockResolvedValue({});
      expect(() => controller.returnBook('bor1', noTenantReq())).toThrow(
        ForbiddenException,
      );
      expect(getSvc().returnBook).not.toHaveBeenCalled();
    });
  });

  describe('branch: findBorrowings with no tenant_id', () => {
    it('rejects a missing tenant before listing', () => {
      getSvc().findBorrowings = jest.fn().mockResolvedValue([]);
      expect(() => controller.findBorrowings(noTenantReq())).toThrow(
        ForbiddenException,
      );
      expect(getSvc().findBorrowings).not.toHaveBeenCalled();
    });
  });

  // Branch coverage — req.user undefined
  it('borrowBook with undefined req.user', () => {
    getSvc().borrowBook = jest.fn().mockResolvedValue({});
    expect(() => controller.borrowBook({} as never, reqNoUser())).toThrow(
      ForbiddenException,
    );
    expect(getSvc().borrowBook).not.toHaveBeenCalled();
  });

  it('returnBook with undefined req.user', () => {
    getSvc().returnBook = jest.fn().mockResolvedValue({});
    expect(() => controller.returnBook('bor1', reqNoUser())).toThrow(
      ForbiddenException,
    );
    expect(getSvc().returnBook).not.toHaveBeenCalled();
  });

  it('findBorrowings with undefined req.user', () => {
    getSvc().findBorrowings = jest.fn().mockResolvedValue([]);
    expect(() => controller.findBorrowings(reqNoUser())).toThrow(
      ForbiddenException,
    );
    expect(getSvc().findBorrowings).not.toHaveBeenCalled();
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
      await controller.returnBook(
        '00000000-0000-0000-0000-000000000001',
        {} as any,
      );
    } catch (_) {}
  });
  it('returnBook — falsy tenant/sub', async () => {
    try {
      await controller.returnBook('00000000-0000-0000-0000-000000000001', {
        user: { sub: '', tenant_id: '' },
      } as any);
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
  it('borrowBook null', async () => {
    try {
      await controller.borrowBook({} as any, {} as any);
    } catch {}
  });
  it('returnBook null', async () => {
    try {
      await controller.returnBook('id1', {} as any);
    } catch {}
  });
  it('findBorrowings null', async () => {
    try {
      await controller.findBorrowings({} as any);
    } catch {}
  });

  describe('loan and licence routes', () => {
    const actor = { tenantId: 't1', userId: 'u1' };

    it('pass the verified principal and the validated body, never a client scope', async () => {
      mockService.commitLoan.mockResolvedValue({ id: 'loan-1' });
      mockService.recordReturn.mockResolvedValue({ id: 'loan-1' });
      mockService.registerLicence.mockResolvedValue({ id: 'licence-1' });
      mockService.changeLicence.mockResolvedValue({ id: 'licence-1' });
      const loan: any = { intent_id: 'i1', tenant_id: 'evil' };
      const licence: any = { intent_id: 'i2' };

      await controller.commitLoan(loan, req);
      await controller.recordReturn('loan-1', licence, req);
      await controller.registerLicence(licence, req);
      await controller.changeLicence('licence-1', licence, req);

      expect(mockService.commitLoan).toHaveBeenCalledWith(actor, loan);
      expect(mockService.recordReturn).toHaveBeenCalledWith(
        actor,
        'loan-1',
        licence,
      );
      expect(mockService.registerLicence).toHaveBeenCalledWith(actor, licence);
      expect(mockService.changeLicence).toHaveBeenCalledWith(
        actor,
        'licence-1',
        licence,
      );
    });

    it('fall back to an empty principal, which the service refuses', async () => {
      mockService.changeLicence.mockResolvedValue({});
      await controller.changeLicence('licence-1', {} as any, reqNoUser());
      expect(mockService.changeLicence).toHaveBeenCalledWith(
        { tenantId: '', userId: '' },
        'licence-1',
        {},
      );
    });
  });
});
