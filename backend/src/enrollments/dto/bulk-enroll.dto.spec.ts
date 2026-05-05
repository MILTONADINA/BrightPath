import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { BulkEnrollDto } from './bulk-enroll.dto';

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
});
