import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateStudentDto } from './create-student.dto';
import { CreateStudentWithProfileDto } from './create-student-with-profile.dto';
import { ImportStudentRecordDto } from './import-student-record.dto';
import { UpdateStudentDto } from './update-student.dto';

describe('student admission-number DTO validation', () => {
  it.each([
    [CreateStudentDto, 'admission_number'],
    [ImportStudentRecordDto, 'admission_number'],
    [CreateStudentWithProfileDto, 'p_admission_number'],
    [UpdateStudentDto, 'admission_number'],
  ])('%s rejects a whitespace-only admission number', async (Dto, field) => {
    const dto = plainToInstance(Dto, { [field]: '   ' });
    const errors = await validate(dto);
    expect(errors.find((error) => error.property === field)).toBeDefined();
  });

  it('keeps the students admission-number update limit aligned with VarChar(100)', async () => {
    const dto = plainToInstance(UpdateStudentDto, {
      admission_number: 'A'.repeat(100),
    });
    const errors = await validate(dto);
    expect(
      errors.find((error) => error.property === 'admission_number'),
    ).toBeUndefined();
  });
});
