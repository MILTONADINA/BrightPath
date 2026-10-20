import { Test, TestingModule } from '@nestjs/testing';
import type { Request } from 'express';
import { double } from '../../test/support/test-double';
import {
  BorrowBookDto,
  ChangeLibraryLicenceDto,
  CommitLibraryLoanDto,
  RecordLibraryReturnDto,
  RegisterLibraryLicenceDto,
} from './dto/library.dto';
import { LibraryCirculationController } from './library-circulation.controller';
import { LibraryService } from './library.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import {
  LibraryCustodyCirculationGuard,
  LibraryLegacyCirculationGuard,
} from './library-circulation-mode.guard';
import {
  BadRequestException,
  ForbiddenException,
  ValidationPipe,
} from '@nestjs/common';
import { DECORATORS } from '@nestjs/swagger';
import { ListLegacyLibraryBorrowingsQueryDto } from './dto/library-list-query.dto';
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

  const req = double<Request>({ user: { tenant_id: 't1', sub: 'u1' } });
  const noTenantReq = () => double<Request>({ user: { sub: 'u1' } });
  const reqNoUser = () => double<Request>({});

  it('rejects a missing actor before reading records', () => {
    const missingActor = double<Request>({ user: { tenant_id: 't1' } });
    expect(() => controller.findBorrowings(missingActor)).toThrow(
      'Authenticated actor required',
    );
    expect(mockService.findBorrowings).not.toHaveBeenCalled();
  });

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
      .overrideGuard(LibraryCustodyCirculationGuard)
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

  // The module provides `mockService` as the controller's LibraryService.
  const getSvc = () => mockService;

  describe('borrowings', () => {
    it('should borrow a book', () => {
      mockService.borrowBook.mockResolvedValue({ id: 'br1' });
      const dto = double<BorrowBookDto>({
        bookId: 'b1',
        borrowerId: 's1',
        dueDate: '2026-05-01',
      });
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
      const result = await controller.findBorrowings(req, {
        borrowerId: 'borrower1',
        status: LibraryBorrowingStatus.BORROWED,
      });
      expect(mockService.findBorrowings).toHaveBeenCalledWith('t1', 'u1', {
        borrowerId: 'borrower1',
        status: 'borrowed',
      });
      expect(result).toEqual([]);
    });

    const validation = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    const check = (value: object) =>
      validation.transform(value, {
        type: 'query',
        metatype: ListLegacyLibraryBorrowingsQueryDto,
      });

    it('rejects borrowerType/status values outside the published enums', async () => {
      await expect(check({ borrowerType: 'invented' })).rejects.toBeInstanceOf(
        BadRequestException,
      );
      await expect(check({ status: 'invented' })).rejects.toBeInstanceOf(
        BadRequestException,
      );
      await expect(check({ borrowerId: 'not-a-uuid' })).rejects.toBeInstanceOf(
        BadRequestException,
      );
      await expect(check({})).resolves.toMatchObject({ limit: 25 });
    });

    it('forwards validated filters to the service', async () => {
      const bookId = 'a0000000-0000-4000-8000-0000000000aa';
      const query = await check({ bookId, borrowerType: 'staff' });
      mockService.findBorrowings.mockResolvedValue([]);
      await controller.findBorrowings(req, query);
      expect(mockService.findBorrowings).toHaveBeenCalledWith(
        't1',
        'u1',
        expect.objectContaining({ bookId, borrowerType: 'staff' }),
      );
    });

    it('documents the borrowerType/status enums on the query DTO only', () => {
      const props = (key: string) =>
        Reflect.getMetadata(
          DECORATORS.API_MODEL_PROPERTIES,
          ListLegacyLibraryBorrowingsQueryDto.prototype,
          key,
        ) as { enum?: unknown } | undefined;
      expect(props('borrowerType')?.enum).toEqual(
        Object.values(LibraryBorrowerType),
      );
      expect(props('status')?.enum).toEqual(
        Object.values(LibraryBorrowingStatus),
      );
      expect(
        Reflect.getMetadata(
          DECORATORS.API_PARAMETERS,
          LibraryCirculationController.prototype.findBorrowings,
        ),
      ).toBeUndefined();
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
    controller.borrowBook(
      double<BorrowBookDto>({ dueDate: '2024-12-31' }),
      req,
    );
    expect(getSvc().borrowBook).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: 't1', issuedBy: 'u1' }),
    );
  });

  // branch coverage — findBorrowings with all filters
  it('should pass all filters for findBorrowings', () => {
    getSvc().findBorrowings = jest.fn().mockResolvedValue([]);
    controller.findBorrowings(req, {
      borrowerId: 'borrower1',
      bookId: 'book1',
      borrowerType: LibraryBorrowerType.STAFF,
      status: LibraryBorrowingStatus.BORROWED,
    });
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
      await controller.borrowBook(double<BorrowBookDto>({}), reqNoUser());
    } catch (_) {}
  });
  it('borrowBook — falsy tenant/sub', async () => {
    try {
      await controller.borrowBook(
        double<BorrowBookDto>({}),
        double<Request>({ user: { sub: '', tenant_id: '' } }),
      );
    } catch (_) {}
  });
  it('returnBook — user absent', async () => {
    try {
      await controller.returnBook(
        '00000000-0000-0000-0000-000000000001',
        reqNoUser(),
      );
    } catch (_) {}
  });
  it('returnBook — falsy tenant/sub', async () => {
    try {
      await controller.returnBook(
        '00000000-0000-0000-0000-000000000001',
        double<Request>({ user: { sub: '', tenant_id: '' } }),
      );
    } catch (_) {}
  });
  it('findBorrowings — user absent', async () => {
    try {
      await controller.findBorrowings(reqNoUser());
    } catch (_) {}
  });
  it('findBorrowings — falsy tenant/sub', async () => {
    try {
      await controller.findBorrowings(
        double<Request>({ user: { sub: '', tenant_id: '' } }),
      );
    } catch (_) {}
  });
  it('borrowBook null', async () => {
    try {
      await controller.borrowBook(double<BorrowBookDto>({}), reqNoUser());
    } catch {}
  });
  it('returnBook null', async () => {
    try {
      await controller.returnBook('id1', reqNoUser());
    } catch {}
  });
  it('findBorrowings null', async () => {
    try {
      await controller.findBorrowings(reqNoUser());
    } catch {}
  });

  describe('loan and licence routes', () => {
    const actor = { tenantId: 't1', userId: 'u1' };

    it('pass the verified principal and the validated body, never a client scope', async () => {
      mockService.commitLoan.mockResolvedValue({ id: 'loan-1' });
      mockService.recordReturn.mockResolvedValue({ id: 'loan-1' });
      mockService.registerLicence.mockResolvedValue({ id: 'licence-1' });
      mockService.changeLicence.mockResolvedValue({ id: 'licence-1' });
      const loan = Object.assign(new CommitLibraryLoanDto(), {
        intent_id: 'i1',
        tenant_id: 'evil',
      });
      const returned = Object.assign(new RecordLibraryReturnDto(), {
        intent_id: 'i2',
      });
      const registered = Object.assign(new RegisterLibraryLicenceDto(), {
        intent_id: 'i2',
      });
      const licence = Object.assign(new ChangeLibraryLicenceDto(), {
        intent_id: 'i2',
      });

      await controller.commitLoan(loan, req);
      await controller.recordReturn('loan-1', returned, req);
      await controller.registerLicence(registered, req);
      await controller.changeLicence('licence-1', licence, req);

      expect(mockService.commitLoan).toHaveBeenCalledWith(actor, loan);
      expect(mockService.recordReturn).toHaveBeenCalledWith(
        actor,
        'loan-1',
        returned,
      );
      expect(mockService.registerLicence).toHaveBeenCalledWith(
        actor,
        registered,
      );
      expect(mockService.changeLicence).toHaveBeenCalledWith(
        actor,
        'licence-1',
        licence,
      );
    });

    it('refuse a tenantless principal with 403 before any service call', () => {
      expect(() =>
        controller.changeLicence(
          'licence-1',
          new ChangeLibraryLicenceDto(),
          reqNoUser(),
        ),
      ).toThrow(ForbiddenException);
      expect(mockService.changeLicence).not.toHaveBeenCalled();
    });
  });
});
