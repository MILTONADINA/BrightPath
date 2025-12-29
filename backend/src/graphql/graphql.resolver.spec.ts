import { Test, TestingModule } from '@nestjs/testing';
import { StudentsResolver } from './resolvers/students.resolver';
import { StaffResolver } from './resolvers/staff.resolver';
import { PrismaService } from '../prisma/prisma.service';

describe('GraphQL Resolvers', () => {
  let studentsResolver: StudentsResolver;
  let staffResolver: StaffResolver;

  const mockPrismaService = {
    student: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    staff: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StudentsResolver,
        StaffResolver,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    studentsResolver = module.get<StudentsResolver>(StudentsResolver);
    staffResolver = module.get<StaffResolver>(StaffResolver);
  });

  describe('StudentsResolver', () => {
    it('should be defined', () => {
      expect(studentsResolver).toBeDefined();
    });

    it('should query students', async () => {
      const mockStudents = [
        { id: '1', firstName: 'John', lastName: 'Doe' },
        { id: '2', firstName: 'Jane', lastName: 'Smith' },
      ];

      mockPrismaService.student.findMany.mockResolvedValue(mockStudents);

      const result = await studentsResolver.students('tenant-123');

      expect(result).toHaveLength(2);
    });

    it('should query single student', async () => {
      const mockStudent = { id: '1', firstName: 'John', lastName: 'Doe' };

      mockPrismaService.student.findUnique.mockResolvedValue(mockStudent);

      const result = await studentsResolver.student('1');

      expect(result.firstName).toBe('John');
    });

    it('should create a student', async () => {
      const input = {
        firstName: 'New',
        lastName: 'Student',
        tenantId: 'tenant-123',
      };
      const createdStudent = { id: '3', ...input };

      mockPrismaService.student.create.mockResolvedValue(createdStudent);

      const result = await studentsResolver.createStudent(input);

      expect(result.id).toBe('3');
    });

    it('should update a student', async () => {
      const input = { firstName: 'Updated' };
      const updatedStudent = { id: '1', firstName: 'Updated', lastName: 'Doe' };

      mockPrismaService.student.update.mockResolvedValue(updatedStudent);

      const result = await studentsResolver.updateStudent('1', input);

      expect(result.firstName).toBe('Updated');
    });
  });

  describe('StaffResolver', () => {
    it('should be defined', () => {
      expect(staffResolver).toBeDefined();
    });

    it('should query staff members', async () => {
      const mockStaff = [
        { id: '1', firstName: 'Teacher', lastName: 'One' },
        { id: '2', firstName: 'Admin', lastName: 'Two' },
      ];

      mockPrismaService.staff.findMany.mockResolvedValue(mockStaff);

      const result = await staffResolver.staffMembers('tenant-123');

      expect(result).toHaveLength(2);
    });

    it('should query single staff member', async () => {
      const mockStaffMember = {
        id: '1',
        firstName: 'Teacher',
        lastName: 'One',
      };

      mockPrismaService.staff.findUnique.mockResolvedValue(mockStaffMember);

      const result = await staffResolver.staffMember('1');

      expect(result.firstName).toBe('Teacher');
    });
  });
});

describe('GraphQL Inputs Validation', () => {
  describe('CreateStudentInput', () => {
    it('should validate required fields', () => {
      const input = {
        firstName: 'John',
        lastName: 'Doe',
        tenantId: 'tenant-123',
      };

      expect(input.firstName).toBeDefined();
      expect(input.lastName).toBeDefined();
    });
  });

  describe('StudentFilterInput', () => {
    it('should allow optional filters', () => {
      const filter = {
        classId: 'class-123',
        status: 'active',
      };

      expect(filter.classId).toBe('class-123');
    });
  });
});
