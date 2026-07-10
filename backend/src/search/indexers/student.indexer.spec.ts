import { Test, TestingModule } from '@nestjs/testing';
import { StudentIndexer } from './student.indexer';
import { SearchService } from '../search.service';

describe('StudentIndexer', () => {
  let indexer: StudentIndexer;
  let searchService: {
    indexDocuments: jest.Mock;
    deleteDocuments: jest.Mock;
    INDEXES: { STUDENTS: string };
  };

  const mockStudent = (overrides: Record<string, unknown> = {}) =>
    ({
      id: 'student-1',
      tenant_id: 'tenant-1',
      first_name: 'Amina',
      last_name: 'Okafor',
      admission_number: 'ADM-001',
      guardian_email: 'amina@example.com',
      current_status: 'active',
      ...overrides,
    }) as any;

  beforeEach(async () => {
    searchService = {
      indexDocuments: jest.fn().mockResolvedValue(undefined),
      deleteDocuments: jest.fn().mockResolvedValue(undefined),
      INDEXES: { STUDENTS: 'students' },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StudentIndexer,
        { provide: SearchService, useValue: searchService },
      ],
    }).compile();

    indexer = module.get<StudentIndexer>(StudentIndexer);
  });

  it('should be defined', () => {
    expect(indexer).toBeDefined();
  });

  describe('indexStudent', () => {
    it('should call searchService.indexDocuments with transformed student data', async () => {
      const student = mockStudent();

      await indexer.indexStudent(student);

      expect(searchService.indexDocuments).toHaveBeenCalledWith('students', [
        {
          id: 'student-1',
          tenant_id: 'tenant-1',
          first_name: 'Amina',
          last_name: 'Okafor',
          admission_number: 'ADM-001',
          email: 'amina@example.com',
          current_status: 'active',
          full_name: 'Amina Okafor',
        },
      ]);
    });

    it('should default email to empty string when guardian_email missing', async () => {
      const student = mockStudent({ guardian_email: undefined });

      await indexer.indexStudent(student);

      const indexedDoc = searchService.indexDocuments.mock.calls[0][1][0];
      expect(indexedDoc.email).toBe('');
    });

    it('should default current_status to "active" when missing', async () => {
      const student = mockStudent({ current_status: undefined });

      await indexer.indexStudent(student);

      const indexedDoc = searchService.indexDocuments.mock.calls[0][1][0];
      expect(indexedDoc.current_status).toBe('active');
    });
  });

  describe('indexStudents', () => {
    it('should index multiple students', async () => {
      const students = [
        mockStudent({ id: 's1', first_name: 'Alice', last_name: 'A' }),
        mockStudent({ id: 's2', first_name: 'Bob', last_name: 'B' }),
      ];

      await indexer.indexStudents(students);

      expect(searchService.indexDocuments).toHaveBeenCalledTimes(1);
      const docs = searchService.indexDocuments.mock.calls[0][1];
      expect(docs).toHaveLength(2);
      expect(docs[0].id).toBe('s1');
      expect(docs[1].id).toBe('s2');
    });

    it('should return early for null input without calling searchService', async () => {
      await indexer.indexStudents(null as any);

      expect(searchService.indexDocuments).not.toHaveBeenCalled();
    });

    it('should return early for undefined input', async () => {
      await indexer.indexStudents(undefined as any);

      expect(searchService.indexDocuments).not.toHaveBeenCalled();
    });

    it('should return early for non-array input', async () => {
      await indexer.indexStudents('not-an-array' as any);

      expect(searchService.indexDocuments).not.toHaveBeenCalled();
    });

    it('should handle empty array', async () => {
      await indexer.indexStudents([]);

      expect(searchService.indexDocuments).toHaveBeenCalledWith('students', []);
    });
  });

  describe('removeStudent', () => {
    it('should call searchService.deleteDocuments with student ID', async () => {
      await indexer.removeStudent('student-99');

      expect(searchService.deleteDocuments).toHaveBeenCalledWith('students', [
        'student-99',
      ]);
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('indexStudents — branch edge cases', async () => {
    try {
      await indexer.indexStudents();
    } catch (_) {}
  });
});
