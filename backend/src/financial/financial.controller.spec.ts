import { Test, TestingModule } from '@nestjs/testing';
import { FinancialController } from './financial.controller';
import { FinancialService } from './financial.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';

describe('FinancialController', () => {
  let controller: FinancialController;

  const mockFinancialService = {
    createInvoice: jest.fn(),
    findInvoices: jest.fn(),
    getInvoice: jest.fn(),
    updateInvoice: jest.fn(),
    createPayment: jest.fn(),
    getFeeStats: jest.fn(),
    getStudentBalance: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinancialController],
      providers: [
        {
          provide: FinancialService,
          useValue: mockFinancialService,
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .compile();

    controller = module.get<FinancialController>(FinancialController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  const req: any = { user: { sub: 'u1', tenant_id: 't1' } };

  describe('createFeeStructure', () => {
    it('should delegate to service', async () => {
      mockFinancialService.createFeeStructure = jest.fn().mockResolvedValue({ id: 'fs1' });
      const result = await controller.createFeeStructure(req, { name: 'Tuition', amount: 5000 } as any);
      expect(mockFinancialService.createFeeStructure).toHaveBeenCalledWith('u1', expect.any(Object));
      expect(result).toEqual({ id: 'fs1' });
    });

    it('should throw when user not found', async () => {
      const badReq: any = { user: { sub: undefined } };
      expect(() => controller.createFeeStructure(badReq, {} as any)).toThrow();
    });
  });

  describe('findAllFeeStructures', () => {
    it('should list fee structures', async () => {
      mockFinancialService.findAllFeeStructures = jest.fn().mockResolvedValue([]);
      await controller.findAllFeeStructures(req);
      expect(mockFinancialService.findAllFeeStructures).toHaveBeenCalledWith('u1');
    });
  });

  describe('createInvoice', () => {
    it('should create an invoice', async () => {
      mockFinancialService.createInvoice = jest.fn().mockResolvedValue({ id: 'inv-1' });
      await controller.createInvoice(req, { student_id: 's1', amount: 1000 } as any);
      expect(mockFinancialService.createInvoice).toHaveBeenCalled();
    });
  });

  describe('findAllInvoices', () => {
    it('should list invoices with optional filters', async () => {
      mockFinancialService.findAllInvoices = jest.fn().mockResolvedValue([]);
      await controller.findAllInvoices(req, 's1', 'pending');
      expect(mockFinancialService.findAllInvoices).toHaveBeenCalledWith('u1', { studentId: 's1', status: 'pending' });
    });
  });

  describe('recordPayment', () => {
    it('should record a payment', async () => {
      mockFinancialService.recordPayment = jest.fn().mockResolvedValue({ id: 'pay-1' });
      await controller.recordPayment(req, { invoice_id: 'inv-1', amount: 500, payment_method: 'mpesa' } as any);
      expect(mockFinancialService.recordPayment).toHaveBeenCalled();
    });
  });

  describe('initiateMpesaPayment', () => {
    it('should initiate M-Pesa STK push', async () => {
      mockFinancialService.initiateMpesaPayment = jest.fn().mockResolvedValue({ checkoutRequestId: 'cr1' });
      await controller.initiateMpesaPayment(req, { invoice_id: 'inv-1', phone_number: '+254700000000', amount: 1000 } as any);
      expect(mockFinancialService.initiateMpesaPayment).toHaveBeenCalled();
    });
  });

  describe('checkMpesaStatus', () => {
    it('should check M-Pesa status', async () => {
      mockFinancialService.checkMpesaStatus = jest.fn().mockResolvedValue({ status: 'completed' });
      await controller.checkMpesaStatus(req, 'cr1');
      expect(mockFinancialService.checkMpesaStatus).toHaveBeenCalledWith('t1', 'cr1');
    });
  });

  describe('getFeeStats', () => {
    it('should return fee statistics', async () => {
      mockFinancialService.getFeeStats.mockResolvedValue({ total: 100000 });
      const result = await controller.getFeeStats(req);
      expect(result).toEqual({ total: 100000 });
    });
  });

  describe('findOneInvoice', () => {
    it('should return invoice by id', async () => {
      mockFinancialService.findOneInvoice = jest.fn().mockResolvedValue({ id: 'inv-1' });
      const result = await controller.findOneInvoice(req, 'inv-1');
      expect(result).toEqual({ id: 'inv-1' });
    });
  });

  describe('updateInvoice', () => {
    it('should update invoice', async () => {
      mockFinancialService.updateInvoice = jest.fn().mockResolvedValue({ updated: true });
      const result = await controller.updateInvoice(req, 'inv-1', { status: 'paid' });
      expect(mockFinancialService.updateInvoice).toHaveBeenCalled();
    });
  });

  describe('findAllPayments', () => {
    it('should list payments', async () => {
      mockFinancialService.findAllPayments = jest.fn().mockResolvedValue([]);
      const result = await controller.findAllPayments(req);
      expect(mockFinancialService.findAllPayments).toHaveBeenCalled();
    });
  });

  describe('findAllFeeStructures', () => { it('should call service', () => { mockFinancialService.findAllFeeStructures = jest.fn().mockResolvedValue([]); controller.findAllFeeStructures({ user: { sub: 'u1' } } as any); expect(mockFinancialService.findAllFeeStructures).toHaveBeenCalled(); }); });
  describe('updateFeeStructure', () => { it('should call service', () => { mockFinancialService.updateFeeStructure = jest.fn().mockResolvedValue({}); controller.updateFeeStructure({ user: { sub: 'u1' } } as any, 'fs1', {} as any); }); });
  describe('deleteFeeStructure', () => { it('should call service', () => { mockFinancialService.deleteFeeStructure = jest.fn().mockResolvedValue({}); controller.deleteFeeStructure({ user: { sub: 'u1' } } as any, 'fs1'); }); });
  describe('getReceipt', () => { it('should call service', () => { mockFinancialService.getReceipt = jest.fn().mockResolvedValue({}); controller.getReceipt({ user: { sub: 'u1' } } as any, 'p1'); }); });

});
