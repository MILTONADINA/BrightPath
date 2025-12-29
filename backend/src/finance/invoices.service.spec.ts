import { Test, TestingModule } from '@nestjs/testing';
import { InvoicesService } from './invoices.service';
import { PrismaService } from '../prisma/prisma.service';

describe('InvoicesService', () => {
  let service: InvoicesService;

  const mockPrismaService = {
    invoice: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    invoiceItem: {
      createMany: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InvoicesService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<InvoicesService>(InvoicesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAll', () => {
    it('should return all invoices for a tenant', async () => {
      const mockInvoices = [
        {
          id: '1',
          invoiceNumber: 'INV-001',
          totalAmount: 5000,
          status: 'pending',
        },
        {
          id: '2',
          invoiceNumber: 'INV-002',
          totalAmount: 3000,
          status: 'paid',
        },
      ];

      mockPrismaService.invoice.findMany.mockResolvedValue(mockInvoices);

      const result = await service.findAll('tenant-123');

      expect(result).toEqual(mockInvoices);
    });

    it('should filter invoices by status', async () => {
      const mockInvoices = [
        {
          id: '2',
          invoiceNumber: 'INV-002',
          totalAmount: 3000,
          status: 'paid',
        },
      ];

      mockPrismaService.invoice.findMany.mockResolvedValue(mockInvoices);

      const result = await service.findAll('tenant-123', { status: 'paid' });

      expect(result).toEqual(mockInvoices);
    });
  });

  describe('findOne', () => {
    it('should return a single invoice with items', async () => {
      const mockInvoice = {
        id: '1',
        invoiceNumber: 'INV-001',
        items: [{ id: '1', description: 'Tuition', amount: 5000 }],
      };

      mockPrismaService.invoice.findUnique.mockResolvedValue(mockInvoice);

      const result = await service.findOne('1');

      expect(result).toEqual(mockInvoice);
    });
  });

  describe('create', () => {
    it('should create a new invoice with items', async () => {
      const createDto = {
        tenantId: 'tenant-123',
        studentId: 'student-123',
        items: [{ description: 'Tuition', amount: 5000 }],
      };

      const createdInvoice = {
        id: '1',
        invoiceNumber: 'INV-001',
        ...createDto,
      };

      mockPrismaService.invoice.create.mockResolvedValue(createdInvoice);

      const result = await service.create(createDto);

      expect(result).toBeDefined();
      expect(result.id).toBe('1');
    });
  });

  describe('updateStatus', () => {
    it('should update invoice status to paid', async () => {
      const updatedInvoice = { id: '1', status: 'paid', paidAt: new Date() };

      mockPrismaService.invoice.update.mockResolvedValue(updatedInvoice);

      const result = await service.updateStatus('1', 'paid');

      expect(result.status).toBe('paid');
    });
  });

  describe('getOverdueInvoices', () => {
    it('should return overdue invoices', async () => {
      const mockOverdue = [
        {
          id: '1',
          invoiceNumber: 'INV-001',
          dueDate: new Date('2024-01-01'),
          status: 'pending',
        },
      ];

      mockPrismaService.invoice.findMany.mockResolvedValue(mockOverdue);

      const result = await service.getOverdueInvoices('tenant-123');

      expect(result).toEqual(mockOverdue);
    });
  });
});
