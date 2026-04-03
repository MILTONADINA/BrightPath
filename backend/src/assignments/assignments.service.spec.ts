import { Test, TestingModule } from '@nestjs/testing';
import { AssignmentsService } from './assignments.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AssignmentsService', () => {
  let service: AssignmentsService;

  const mockPrismaService = {
    lms_assignments: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
    lms_submissions: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AssignmentsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<AssignmentsService>(AssignmentsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create an assignment with correct tenant_id', async () => {
      const dto = {
        course_id: 'course-1',
        class_section_id: 'class-1',
        subject_id: 'subject-1',
        title: 'Homework 1',
        due_date: '2025-06-01',
      };
      mockPrismaService.lms_assignments.create.mockResolvedValue({ id: 'assign-1', ...dto });

      const result = await service.create(dto as any, 'tenant-1', 'user-1');

      expect(mockPrismaService.lms_assignments.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ tenant_id: 'tenant-1' }),
        }),
      );
      expect(result.id).toBe('assign-1');
    });
  });
});
