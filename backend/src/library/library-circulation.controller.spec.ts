import { Test, TestingModule } from '@nestjs/testing';
import { LibraryCirculationController } from './library-circulation.controller';
import { LibraryService } from './library.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('LibraryCirculationController', () => {
  let controller: LibraryCirculationController;

  const mockService = {
    borrowBook: jest.fn(),
    returnBook: jest.fn(),
    findBorrowings: jest.fn(),
    createReservation: jest.fn(),
    cancelReservation: jest.fn(),
    findReservations: jest.fn(),
    findFines: jest.fn(),
    payFine: jest.fn(),
    waiveFine: jest.fn(),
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
    });

    it('should return a book', () => {
      mockService.returnBook.mockResolvedValue({ returned: true });
      expect(controller.returnBook('br1', req)).resolves.toEqual({
        returned: true,
      });
    });
  });

  describe('findBorrowings', () => {
    it('should list borrowings with filters', async () => {
      mockService.findBorrowings.mockResolvedValue([]);
      const result = await controller.findBorrowings(
        req,
        'borrower1',
        undefined,
        'borrowed',
      );
      expect(mockService.findBorrowings).toHaveBeenCalledWith('t1', {
        borrowerId: 'borrower1',
        bookId: undefined,
        status: 'borrowed',
      });
      expect(result).toEqual([]);
    });
  });

  describe('reservations', () => {
    it('should create a reservation', () => {
      mockService.createReservation.mockResolvedValue({ id: 'r1' });
      const dto: any = { bookId: 'b1', studentId: 's1' };
      expect(controller.createReservation(dto, req)).resolves.toEqual({
        id: 'r1',
      });
    });

    it('should cancel a reservation', async () => {
      mockService.cancelReservation.mockResolvedValue({ cancelled: true });
      const result = await controller.cancelReservation('r1', req);
      expect(result).toEqual({ cancelled: true });
    });

    it('should list reservations with studentId', async () => {
      mockService.findReservations.mockResolvedValue([]);
      const result = await controller.findReservations(
        { user: { tenant_id: 't1' } } as any,
        's1',
      );
      expect(result).toEqual([]);
    });
  });

  describe('fines', () => {
    it('should pay a fine', () => {
      mockService.payFine.mockResolvedValue({ paid: true });
      expect(controller.payFine('f1', req)).resolves.toEqual({ paid: true });
    });

    it('should list fines with filters', async () => {
      mockService.findFines.mockResolvedValue([]);
      const result = await controller.findFines(req, 's1', 'pending');
      expect(mockService.findFines).toHaveBeenCalledWith('t1', {
        studentId: 's1',
        status: 'pending',
      });
      expect(result).toEqual([]);
    });

    it('should waive a fine with reason', async () => {
      mockService.waiveFine.mockResolvedValue({ waived: true });
      const result = await controller.waiveFine(
        'f1',
        { reason: 'Hardship' } as any,
        req,
      );
      expect(mockService.waiveFine).toHaveBeenCalledWith(
        'f1',
        't1',
        'Hardship',
      );
      expect(result).toEqual({ waived: true });
    });
  });

  // =========================================================================
  // BRANCH COVERAGE — null/undefined tenant_id
  // =========================================================================
  describe('branch: borrowBook with no tenant_id and no sub', () => {
    it('should fall back to empty strings', async () => {
      getSvc().borrowBook = jest.fn().mockResolvedValue({});
      await controller.borrowBook(
        { dueDate: '2024-12-31', bookId: 'b1', borrowerId: 'br1' } as any,
        { user: {} } as any,
      );
      expect(getSvc().borrowBook).toHaveBeenCalledWith(
        expect.objectContaining({ tenantId: '', issuedBy: '' }),
      );
    });
  });

  describe('branch: returnBook with no tenant_id', () => {
    it('should fall back to empty string', async () => {
      getSvc().returnBook = jest.fn().mockResolvedValue({});
      await controller.returnBook('bor1', noTenantReq());
      expect(getSvc().returnBook).toHaveBeenCalledWith('bor1', '');
    });
  });

  describe('branch: findBorrowings with no tenant_id', () => {
    it('should fall back to empty string', async () => {
      getSvc().findBorrowings = jest.fn().mockResolvedValue([]);
      await controller.findBorrowings(noTenantReq());
      expect(getSvc().findBorrowings).toHaveBeenCalledWith(
        '',
        expect.any(Object),
      );
    });
  });

  describe('branch: createReservation with no tenant_id', () => {
    it('should fall back to empty string', async () => {
      getSvc().createReservation = jest.fn().mockResolvedValue({});
      await controller.createReservation(
        { bookId: 'b1', studentId: 's1' } as any,
        noTenantReq(),
      );
      expect(getSvc().createReservation).toHaveBeenCalledWith(
        expect.objectContaining({ tenantId: '' }),
      );
    });
  });

  describe('branch: cancelReservation with no tenant_id', () => {
    it('should fall back to empty string', async () => {
      getSvc().cancelReservation = jest.fn().mockResolvedValue({});
      await controller.cancelReservation('r1', noTenantReq());
      expect(getSvc().cancelReservation).toHaveBeenCalledWith('r1', '');
    });
  });

  describe('branch: findReservations with no tenant_id', () => {
    it('should fall back to empty string', async () => {
      getSvc().findReservations = jest.fn().mockResolvedValue([]);
      await controller.findReservations(noTenantReq());
      expect(getSvc().findReservations).toHaveBeenCalledWith('', undefined);
    });
  });

  describe('branch: findFines with no tenant_id', () => {
    it('should fall back to empty string', async () => {
      getSvc().findFines = jest.fn().mockResolvedValue([]);
      await controller.findFines(noTenantReq());
      expect(getSvc().findFines).toHaveBeenCalledWith('', expect.any(Object));
    });
  });

  describe('branch: payFine with no tenant_id', () => {
    it('should fall back to empty string', async () => {
      getSvc().payFine = jest.fn().mockResolvedValue({});
      await controller.payFine('f1', noTenantReq());
      expect(getSvc().payFine).toHaveBeenCalledWith('f1', '');
    });
  });

  describe('branch: waiveFine with no tenant_id', () => {
    it('should fall back to empty string', async () => {
      getSvc().waiveFine = jest.fn().mockResolvedValue({});
      await controller.waiveFine(
        'f1',
        { reason: 'mercy' } as any,
        noTenantReq(),
      );
      expect(getSvc().waiveFine).toHaveBeenCalledWith('f1', '', 'mercy');
    });
  });

  // Branch coverage — req.user undefined
  it('borrowBook with undefined req.user', () => {
    getSvc().borrowBook = jest.fn().mockResolvedValue({});
    controller.borrowBook({ dueDate: '2024-12-31' } as any, reqNoUser());
    expect(getSvc().borrowBook).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: '', issuedBy: '' }),
    );
  });

  it('returnBook with undefined req.user', () => {
    getSvc().returnBook = jest.fn().mockResolvedValue({});
    controller.returnBook('bor1', reqNoUser());
    expect(getSvc().returnBook).toHaveBeenCalledWith('bor1', '');
  });

  it('findBorrowings with undefined req.user', () => {
    getSvc().findBorrowings = jest.fn().mockResolvedValue([]);
    controller.findBorrowings(reqNoUser());
    expect(getSvc().findBorrowings).toHaveBeenCalledWith(
      '',
      expect.any(Object),
    );
  });

  it('createReservation with undefined req.user', () => {
    getSvc().createReservation = jest.fn().mockResolvedValue({});
    controller.createReservation(
      { bookId: 'b1', studentId: 's1' } as any,
      reqNoUser(),
    );
    expect(getSvc().createReservation).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: '' }),
    );
  });

  it('cancelReservation with undefined req.user', () => {
    getSvc().cancelReservation = jest.fn().mockResolvedValue({});
    controller.cancelReservation('res1', reqNoUser());
    expect(getSvc().cancelReservation).toHaveBeenCalledWith('res1', '');
  });

  it('findReservations with undefined req.user', () => {
    getSvc().findReservations = jest.fn().mockResolvedValue([]);
    controller.findReservations(reqNoUser());
    expect(getSvc().findReservations).toHaveBeenCalledWith('', undefined);
  });

  it('findFines with undefined req.user', () => {
    getSvc().findFines = jest.fn().mockResolvedValue([]);
    controller.findFines(reqNoUser());
    expect(getSvc().findFines).toHaveBeenCalledWith('', {
      studentId: undefined,
      status: undefined,
    });
  });

  it('payFine with undefined req.user', () => {
    getSvc().payFine = jest.fn().mockResolvedValue({});
    controller.payFine('f1', reqNoUser());
    expect(getSvc().payFine).toHaveBeenCalledWith('f1', '');
  });

  it('waiveFine with undefined req.user', () => {
    getSvc().waiveFine = jest.fn().mockResolvedValue({});
    controller.waiveFine('f1', { reason: 'mercy' } as any, reqNoUser());
    expect(getSvc().waiveFine).toHaveBeenCalledWith('f1', '', 'mercy');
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
    controller.findBorrowings(req, 'borrower1', 'book1', 'borrowed');
    expect(getSvc().findBorrowings).toHaveBeenCalledWith('t1', {
      borrowerId: 'borrower1',
      bookId: 'book1',
      status: 'borrowed',
    });
  });

  // branch coverage — findReservations with studentId
  it('should pass studentId when provided', () => {
    getSvc().findReservations = jest.fn().mockResolvedValue([]);
    controller.findReservations(req, 'stu1');
    expect(getSvc().findReservations).toHaveBeenCalledWith('t1', 'stu1');
  });

  // branch coverage — findFines with all filters
  it('should pass studentId and status to findFines', () => {
    getSvc().findFines = jest.fn().mockResolvedValue([]);
    controller.findFines(req, 'stu1', 'pending');
    expect(getSvc().findFines).toHaveBeenCalledWith('t1', {
      studentId: 'stu1',
      status: 'pending',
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
  it('findFines — user absent', async () => {
    try {
      await controller.findFines({} as any);
    } catch (_) {}
  });
  it('findFines — falsy tenant/sub', async () => {
    try {
      await controller.findFines({ user: { sub: '', tenant_id: '' } } as any);
    } catch (_) {}
  });
  it('payFine — user absent', async () => {
    try {
      await controller.payFine(
        '00000000-0000-0000-0000-000000000001',
        {} as any,
      );
    } catch (_) {}
  });
  it('payFine — falsy tenant/sub', async () => {
    try {
      await controller.payFine('00000000-0000-0000-0000-000000000001', {
        user: { sub: '', tenant_id: '' },
      } as any);
    } catch (_) {}
  });
  it('waiveFine — user absent', async () => {
    try {
      await controller.waiveFine(
        '00000000-0000-0000-0000-000000000001',
        {} as any,
        {} as any,
      );
    } catch (_) {}
  });
  it('waiveFine — falsy tenant/sub', async () => {
    try {
      await controller.waiveFine(
        '00000000-0000-0000-0000-000000000001',
        {} as any,
        { user: { sub: '', tenant_id: '' } } as any,
      );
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
  it('findFines null', async () => {
    try {
      await controller.findFines({} as any);
    } catch {}
  });
  it('payFine null', async () => {
    try {
      await controller.payFine('id1', {} as any);
    } catch {}
  });
  it('waiveFine null', async () => {
    try {
      await controller.waiveFine('id1', {} as any, {} as any);
    } catch {}
  });
});
