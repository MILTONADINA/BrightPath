import { Test, TestingModule } from '@nestjs/testing';
import { FinancialInvoicesController } from './financial-invoices.controller';
import { FinancialService } from './financial.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';

describe('FinancialInvoicesController', () => {
  let controller: FinancialInvoicesController;
  let financial: Record<string, jest.Mock>;

  const req = (overrides: Record<string, unknown> = {}) =>
    ({ user: { sub: 'user-1', tenant_id: 'tenant-1', ...overrides } }) as any;

  beforeEach(async () => {
    financial = {
      createInvoice: jest.fn(),
      findAllInvoices: jest.fn(),
      findOneInvoice: jest.fn(),
      updateInvoice: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinancialInvoicesController],
      providers: [{ provide: FinancialService, useValue: financial }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(FinancialInvoicesController);
  });

  afterEach(() => jest.clearAllMocks());

  describe('createInvoice', () => {
    it('passes JWT tenant + caller and body', () => {
      financial.createInvoice.mockReturnValue({ id: 'inv-1' });
      const body = { student_id: 'stu-1', amount: 5000 } as any;
      const result = controller.createInvoice(req(), body);
      expect(financial.createInvoice).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        body,
      );
      expect(result).toEqual({ id: 'inv-1' });
    });

    it('forwards even with optional fields populated', () => {
      const body = {
        student_id: 'stu-1',
        amount: 5000,
        due_date: '2026-05-01',
        description: 'Term 2',
        fee_structure_id: 'fs-1',
      } as any;
      controller.createInvoice(req(), body);
      expect(financial.createInvoice).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        body,
      );
    });
  });

  describe('findAllInvoices', () => {
    it('passes student/status filters when present', () => {
      financial.findAllInvoices.mockReturnValue([]);
      controller.findAllInvoices(req(), 'stu-1', 'unpaid');
      expect(financial.findAllInvoices).toHaveBeenCalledWith('tenant-1', {
        studentId: 'stu-1',
        status: 'unpaid',
      });
    });

    it('passes undefined filters when not provided', () => {
      controller.findAllInvoices(req());
      expect(financial.findAllInvoices).toHaveBeenCalledWith('tenant-1', {
        studentId: undefined,
        status: undefined,
      });
    });

    it('passes only studentId when status omitted', () => {
      controller.findAllInvoices(req(), 'stu-1');
      expect(financial.findAllInvoices).toHaveBeenCalledWith('tenant-1', {
        studentId: 'stu-1',
        status: undefined,
      });
    });
  });

  describe('findOneInvoice', () => {
    it('passes user and id', () => {
      financial.findOneInvoice.mockReturnValue({ id: 'inv-1' });
      const result = controller.findOneInvoice(req(), 'inv-1');
      expect(financial.findOneInvoice).toHaveBeenCalledWith(
        'tenant-1',
        'inv-1',
      );
      expect(result).toEqual({ id: 'inv-1' });
    });
  });

  describe('updateInvoice', () => {
    it('passes user, id, and body', () => {
      financial.updateInvoice.mockReturnValue({ id: 'inv-1', status: 'paid' });
      const body = { status: 'paid', paid_amount: 5000 } as any;
      const result = controller.updateInvoice(req(), 'inv-1', body);
      expect(financial.updateInvoice).toHaveBeenCalledWith(
        'tenant-1',
        'inv-1',
        body,
      );
      expect(result).toEqual({ id: 'inv-1', status: 'paid' });
    });
  });

  it('propagates service errors', async () => {
    financial.findOneInvoice.mockRejectedValue(new Error('not found'));
    await expect(controller.findOneInvoice(req(), 'inv-1')).rejects.toThrow(
      'not found',
    );
  });
});
