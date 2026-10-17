import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { StudentsCreateHelpersService } from '../students-create-helpers.service';
import { CreateStudentDto } from './create-student.dto';

const sectionId = 'c3d4e5f6-a7b8-4012-8def-123456789012';
const yearId = 'd4e5f6a7-b8c9-4123-8efa-234567890123';
const base = {
  first_name: 'Ada',
  last_name: 'Lovelace',
  admission_number: 'ADM-1',
  date_of_birth: '2012-01-01',
  gender: 'female',
  enrollment_date: '2026-01-01',
};

describe('CreateStudentDto initial-enrollment pair', () => {
  it.each([{}, { class_section_id: sectionId, academic_year_id: yearId }])(
    'accepts neither or both enrollment identifiers: %o',
    async (pair) => {
      expect(
        await validate(plainToInstance(CreateStudentDto, { ...base, ...pair })),
      ).toHaveLength(0);
    },
  );

  it.each([{ class_section_id: sectionId }, { academic_year_id: yearId }])(
    'rejects a partial pair: %o',
    async (pair) => {
      const errors = await validate(
        plainToInstance(CreateStudentDto, { ...base, ...pair }),
      );
      expect(
        errors.some((error) =>
          ['class_section_id', 'academic_year_id'].includes(error.property),
        ),
      ).toBe(true);
    },
  );

  it('service validation rejects a partial pair before any enrollment write', async () => {
    const helper = new StudentsCreateHelpersService({} as never, {} as never);
    const create = jest.fn();
    await expect(
      helper.attachEnrollment(
        { student_enrollments: { create } } as never,
        'student-1',
        { ...base, class_section_id: sectionId } as CreateStudentDto,
        'tenant-1',
      ),
    ).rejects.toThrow(/must be provided together/i);
    expect(create).not.toHaveBeenCalled();
  });
});
