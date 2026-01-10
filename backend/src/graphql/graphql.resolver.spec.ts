import { Test, TestingModule } from '@nestjs/testing';
import { StudentResolver } from './resolvers/student.resolver';
import { StudentsService } from '../students/students.service';

describe('GraphQL Resolvers', () => {
  let studentResolver: StudentResolver;

  const mockStudentsService = {
    findAll: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StudentResolver,
        {
          provide: StudentsService,
          useValue: mockStudentsService,
        },
      ],
    }).compile();

    studentResolver = module.get<StudentResolver>(StudentResolver);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('StudentResolver', () => {
    it('should be defined', () => {
      expect(studentResolver).toBeDefined();
    });

    it('should query students', async () => {
      const mockStudents = [
        { id: '1', first_name: 'John', last_name: 'Doe' },
        { id: '2', first_name: 'Jane', last_name: 'Smith' },
      ];

      mockStudentsService.findAll.mockResolvedValue({ data: mockStudents });

      const result = await studentResolver.getStudents('tenant-123');

      expect(result).toHaveLength(2);
    });
  });
});
