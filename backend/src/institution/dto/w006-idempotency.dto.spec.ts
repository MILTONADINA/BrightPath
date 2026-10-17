import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  AssignPrefectDutyDto,
  CreateUniversityApplicationDto,
  RecordReadingAssessmentDto,
} from './institution.dto';

describe('W006 client replay identifiers', () => {
  const cases = [
    {
      name: 'prefect duty',
      type: AssignPrefectDutyDto,
      body: {
        prefect_id: '00000000-0000-4000-8000-000000000011',
        duty: 'gate-tag',
        duty_date: '2026-08-17',
      },
    },
    {
      name: 'reading assessment',
      type: RecordReadingAssessmentDto,
      body: {
        student_id: '00000000-0000-4000-8000-000000000012',
        reading_level: 'level-tag',
      },
    },
    {
      name: 'university application',
      type: CreateUniversityApplicationDto,
      body: {
        student_id: '00000000-0000-4000-8000-000000000013',
        university_name: 'University tag',
      },
    },
  ] as const;

  it.each(cases)(
    '$name rejects a missing replay id',
    async ({ type, body }) => {
      const errors = await validate(plainToInstance(type, body));
      expect(errors.map((error) => error.property)).toContain('id');
    },
  );

  it.each(cases)('$name accepts a valid replay id', async ({ type, body }) => {
    const instance = plainToInstance(type, {
      ...body,
      id: '00000000-0000-4000-8000-000000000099',
    });
    const errors = await validate(instance);
    expect(errors).toEqual([]);
  });
});
