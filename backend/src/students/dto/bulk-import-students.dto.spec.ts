import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { BulkImportStudentsDto } from './bulk-import-students.dto';

// A minimal element satisfying CreateStudentDto's required fields.
const validStudent = () => ({
  first_name: 'Ada',
  last_name: 'Lovelace',
  admission_number: 'ADM-001',
  date_of_birth: '2010-03-15',
  gender: 'female',
  enrollment_date: '2025-01-10',
});

describe('BulkImportStudentsDto', () => {
  it('accepts an array of valid student records', async () => {
    const dto = plainToInstance(BulkImportStudentsDto, {
      students: [validStudent()],
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
    expect(dto.students).toHaveLength(1);
  });

  // R4-22: elements are now validated as CreateStudentDto — missing required
  // fields must surface a nested validation error (previously unknown[]).
  it('rejects an element missing required fields (@ValidateNested)', async () => {
    const dto = plainToInstance(BulkImportStudentsDto, {
      students: [{ first_name: 'Ada' }],
    });
    const errors = await validate(dto);
    const studentsErr = errors.find((e) => e.property === 'students');
    expect(studentsErr?.children?.length).toBeGreaterThan(0);
  });

  // R4-22: an arbitrarily large array would spawn N sequential transactions.
  it('rejects more than 100 records (@ArrayMaxSize)', async () => {
    const dto = plainToInstance(BulkImportStudentsDto, {
      students: Array.from({ length: 101 }, () => validStudent()),
    });
    const errors = await validate(dto);
    const studentsErr = errors.find((e) => e.property === 'students');
    expect(studentsErr?.constraints).toHaveProperty('arrayMaxSize');
  });

  it('rejects an empty array (@ArrayMinSize)', async () => {
    const dto = plainToInstance(BulkImportStudentsDto, { students: [] });
    const errors = await validate(dto);
    const studentsErr = errors.find((e) => e.property === 'students');
    expect(studentsErr?.constraints).toHaveProperty('arrayMinSize');
  });

  it('rejects when students is not an array', async () => {
    const dto = plainToInstance(BulkImportStudentsDto, {
      students: 'not-an-array',
    });
    const errors = await validate(dto);
    const studentsErr = errors.find((e) => e.property === 'students');
    expect(studentsErr?.constraints).toHaveProperty('isArray');
  });

  it('plain instantiation does not throw', () => {
    expect(() => new BulkImportStudentsDto()).not.toThrow();
  });
});
