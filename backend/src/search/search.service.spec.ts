import { Test, TestingModule } from '@nestjs/testing';
import { SearchService } from './search.service';
import { PrismaService } from '../prisma/prisma.service';

describe('SearchService', () => {
  let service: SearchService;

  const mockPrismaService = {
    student: { findMany: jest.fn() },
    staff: { findMany: jest.fn() },
    guardian: { findMany: jest.fn() },
    document: { findMany: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SearchService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<SearchService>(SearchService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('globalSearch', () => {
    it('should search across all entities', async () => {
      mockPrismaService.student.findMany.mockResolvedValue([
        { id: 'stu-1', firstName: 'John', lastName: 'Doe' },
      ]);
      mockPrismaService.staff.findMany.mockResolvedValue([]);
      mockPrismaService.guardian.findMany.mockResolvedValue([]);

      const results = await service.globalSearch('tenant-123', 'John');

      expect(results.students).toHaveLength(1);
      expect(results.staff).toHaveLength(0);
    });
  });

  describe('searchStudents', () => {
    it('should search students by name', async () => {
      const mockStudents = [
        { id: '1', firstName: 'John', lastName: 'Doe' },
        { id: '2', firstName: 'Johnny', lastName: 'Smith' },
      ];

      mockPrismaService.student.findMany.mockResolvedValue(mockStudents);

      const results = await service.searchStudents('tenant-123', 'John');

      expect(results).toHaveLength(2);
    });

    it('should search by admission number', async () => {
      const mockStudents = [{ id: '1', admissionNumber: 'STU001' }];

      mockPrismaService.student.findMany.mockResolvedValue(mockStudents);

      const results = await service.searchStudents('tenant-123', 'STU001');

      expect(results[0].admissionNumber).toBe('STU001');
    });
  });

  describe('searchStaff', () => {
    it('should search staff by name', async () => {
      const mockStaff = [
        {
          id: '1',
          firstName: 'Teacher',
          lastName: 'One',
          department: 'Science',
        },
      ];

      mockPrismaService.staff.findMany.mockResolvedValue(mockStaff);

      const results = await service.searchStaff('tenant-123', 'Teacher');

      expect(results).toHaveLength(1);
    });
  });

  describe('searchDocuments', () => {
    it('should search documents by title or content', async () => {
      const mockDocs = [
        { id: '1', title: 'School Policy', type: 'pdf' },
        { id: '2', title: 'Staff Handbook', type: 'pdf' },
      ];

      mockPrismaService.document.findMany.mockResolvedValue(mockDocs);

      const results = await service.searchDocuments('tenant-123', 'Policy');

      expect(results).toHaveLength(1);
    });
  });

  describe('emptyQuery', () => {
    it('should return empty results for empty query', async () => {
      const results = await service.globalSearch('tenant-123', '');

      expect(results.students).toHaveLength(0);
      expect(results.staff).toHaveLength(0);
    });
  });
});
