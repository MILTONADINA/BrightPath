import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  BulkEnrollDto,
  BulkEnrollStudentsDto,
  BatchPromoteDto,
  UpdateEnrollmentDto,
} from './bulk-enroll.dto';

describe('BulkEnrollDto', () => {
  const uuid1 = '550e8400-e29b-41d4-a716-446655440000';
  const uuid2 = '7c9e6679-7425-40de-944b-e07fc1f90ae7';
  const uuid3 = 'f47ac10b-58cc-4372-a567-0e02b2c3d479';
  const uuid4 = '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d';

  it('should pass with valid enrollments', async () => {
    const dto = plainToInstance(BulkEnrollDto, {
      enrollments: [
        {
          student_id: uuid1,
          class_section_id: uuid2,
          grade_level_id: uuid3,
          academic_year_id: uuid4,
        },
      ],
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should fail with empty enrollments array', async () => {
    const dto = plainToInstance(BulkEnrollDto, { enrollments: [] });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('should pass with exactly 100 enrollments (at the cap)', async () => {
    const dto = plainToInstance(BulkEnrollDto, {
      enrollments: Array.from({ length: 100 }, () => ({
        student_id: uuid1,
        class_section_id: uuid2,
        grade_level_id: uuid3,
        academic_year_id: uuid4,
      })),
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should fail with more than 100 enrollments (arrayMaxSize)', async () => {
    const dto = plainToInstance(BulkEnrollDto, {
      enrollments: Array.from({ length: 101 }, () => ({
        student_id: uuid1,
        class_section_id: uuid2,
        grade_level_id: uuid3,
        academic_year_id: uuid4,
      })),
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0].constraints).toHaveProperty('arrayMaxSize');
  });
});

describe('BulkEnrollStudentsDto', () => {
  const uuid = '550e8400-e29b-41d4-a716-446655440000';
  const sectionId = '7c9e6679-7425-40de-944b-e07fc1f90ae7';
  const gradeId = 'f47ac10b-58cc-4372-a567-0e02b2c3d479';
  const yearId = '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d';

  it('should pass with exactly 100 studentIds (at the cap)', async () => {
    const dto = plainToInstance(BulkEnrollStudentsDto, {
      studentIds: Array.from({ length: 100 }, () => uuid),
      classSectionId: sectionId,
      gradeLevelId: gradeId,
      academicYearId: yearId,
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should fail with more than 100 studentIds (arrayMaxSize)', async () => {
    const dto = plainToInstance(BulkEnrollStudentsDto, {
      studentIds: Array.from({ length: 101 }, () => uuid),
      classSectionId: sectionId,
      gradeLevelId: gradeId,
      academicYearId: yearId,
    });
    const errors = await validate(dto);
    const studentIdsError = errors.find((e) => e.property === 'studentIds');
    expect(studentIdsError?.constraints).toHaveProperty('arrayMaxSize');
  });
});

describe('BatchPromoteDto', () => {
  const uuid = '550e8400-e29b-41d4-a716-446655440000';
  const sectionId = '7c9e6679-7425-40de-944b-e07fc1f90ae7';
  const gradeId = 'f47ac10b-58cc-4372-a567-0e02b2c3d479';
  const yearId = '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d';

  it('should pass with exactly 100 enrollmentIds (at the cap)', async () => {
    const dto = plainToInstance(BatchPromoteDto, {
      enrollmentIds: Array.from({ length: 100 }, () => uuid),
      toClassSectionId: sectionId,
      toGradeLevelId: gradeId,
      academicYearId: yearId,
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should fail with more than 100 enrollmentIds (arrayMaxSize)', async () => {
    const dto = plainToInstance(BatchPromoteDto, {
      enrollmentIds: Array.from({ length: 101 }, () => uuid),
      toClassSectionId: sectionId,
      toGradeLevelId: gradeId,
      academicYearId: yearId,
    });
    const errors = await validate(dto);
    const idsError = errors.find((e) => e.property === 'enrollmentIds');
    expect(idsError?.constraints).toHaveProperty('arrayMaxSize');
  });
});

describe('UpdateEnrollmentDto', () => {
  it('rejects transferred because only the atomic transfer route has a target', async () => {
    const dto = plainToInstance(UpdateEnrollmentDto, {
      status: 'transferred',
    });
    const errors = await validate(dto);
    expect(errors[0]?.constraints).toHaveProperty('isIn');
  });
});
