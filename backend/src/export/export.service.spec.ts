import { Test, TestingModule } from '@nestjs/testing';
import { ExportService } from './export.service';
import { PrismaService } from '../prisma/prisma.service';

describe('ExportService', () => {
  let service: ExportService;

  const mockPrismaService = {
    student: { findMany: jest.fn() },
    staff: { findMany: jest.fn() },
    grade: { findMany: jest.fn() },
    attendance: { findMany: jest.fn() },
    invoice: { findMany: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ExportService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<ExportService>(ExportService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('exportStudentsToCsv', () => {
    it('should export students to CSV format', async () => {
      const mockStudents = [
        {
          id: '1',
          admissionNumber: 'STU001',
          firstName: 'John',
          lastName: 'Doe',
        },
        {
          id: '2',
          admissionNumber: 'STU002',
          firstName: 'Jane',
          lastName: 'Smith',
        },
      ];

      mockPrismaService.student.findMany.mockResolvedValue(mockStudents);

      const csv = await service.exportStudentsToCsv('tenant-123');

      expect(csv).toContain('admissionNumber');
      expect(csv).toContain('STU001');
      expect(csv).toContain('Jane');
    });
  });

  describe('exportStudentsToExcel', () => {
    it('should export students to Excel format', async () => {
      const mockStudents = [
        {
          id: '1',
          admissionNumber: 'STU001',
          firstName: 'John',
          lastName: 'Doe',
        },
      ];

      mockPrismaService.student.findMany.mockResolvedValue(mockStudents);

      const buffer = await service.exportStudentsToExcel('tenant-123');

      expect(buffer).toBeInstanceOf(Buffer);
    });
  });

  describe('exportGradesToCsv', () => {
    it('should export grades to CSV', async () => {
      const mockGrades = [
        { studentId: 'stu-1', subjectId: 'math', score: 85 },
        { studentId: 'stu-2', subjectId: 'math', score: 92 },
      ];

      mockPrismaService.grade.findMany.mockResolvedValue(mockGrades);

      const csv = await service.exportGradesToCsv('tenant-123', {});

      expect(csv).toContain('studentId');
      expect(csv).toContain('85');
    });
  });

  describe('exportAttendanceToCsv', () => {
    it('should export attendance records', async () => {
      const mockAttendance = [
        { studentId: 'stu-1', date: '2025-01-15', status: 'present' },
        { studentId: 'stu-2', date: '2025-01-15', status: 'absent' },
      ];

      mockPrismaService.attendance.findMany.mockResolvedValue(mockAttendance);

      const csv = await service.exportAttendanceToCsv('tenant-123', {
        startDate: new Date('2025-01-01'),
        endDate: new Date('2025-01-31'),
      });

      expect(csv).toContain('status');
    });
  });

  describe('exportInvoicesToPdf', () => {
    it('should generate PDF for invoices', async () => {
      const mockInvoices = [
        {
          id: '1',
          invoiceNumber: 'INV-001',
          totalAmount: 5000,
          status: 'paid',
        },
      ];

      mockPrismaService.invoice.findMany.mockResolvedValue(mockInvoices);

      const pdf = await service.exportInvoicesToPdf('tenant-123');

      expect(pdf).toBeInstanceOf(Buffer);
    });
  });
});
