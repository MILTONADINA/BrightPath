import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateStudentDto } from './dto/create-student.dto';
import { UpdateStudentDto } from './dto/update-student.dto';
import { buildLegacyStudentCreateDto } from './legacy-student-import.helper';
import { formatStudentName } from './student-name.helper';
import { ImportStudentRecordDto } from './dto/import-student-record.dto';

/** A create payload that is valid except for the field under test. */
const BASE_CREATE = {
  first_name: 'Amina',
  admission_number: 'ADM-001',
  date_of_birth: '2012-03-04',
  gender: 'female',
  enrollment_date: '2026-01-10',
  guardian_first_name: 'Halima',
  guardian_last_name: 'Bello',
  guardian_phone: '+2348000000000',
  guardian_relationship: 'mother',
};

async function propertyErrors(
  payload: Record<string, unknown>,
  cls: typeof CreateStudentDto | typeof UpdateStudentDto,
  property: string,
): Promise<string[]> {
  const instance = plainToInstance(cls, payload);
  const errors = await validate(instance, { whitelist: true });
  return errors.filter((e) => e.property === property).map((e) => e.property);
}

describe('BPA-UX-PLAIN-CONTENT-AC-001 (FR-016): a learner may have no surname', () => {
  it('accepts a create payload with no last_name at all', async () => {
    expect(
      await propertyErrors(BASE_CREATE, CreateStudentDto, 'last_name'),
    ).toEqual([]);
  });

  it('turns a blank last_name into null, so an empty string is never stored', async () => {
    const instance = plainToInstance(CreateStudentDto, {
      ...BASE_CREATE,
      last_name: '   ',
    });
    expect(instance.last_name).toBeNull();
    expect(
      await propertyErrors(
        { ...BASE_CREATE, last_name: '   ' },
        CreateStudentDto,
        'last_name',
      ),
    ).toEqual([]);
  });

  it('still rejects a surname longer than the 100-character bound', async () => {
    expect(
      await propertyErrors(
        { ...BASE_CREATE, last_name: 'x'.repeat(101) },
        CreateStudentDto,
        'last_name',
      ),
    ).toEqual(['last_name']);
  });

  it('a blank last_name on update clears the surname to null (explicit intent)', () => {
    const instance = plainToInstance(UpdateStudentDto, { last_name: '' });
    expect(instance.last_name).toBeNull();
  });

  it('legacy import never invents a surname from the admission number', () => {
    const dto = plainToInstance(ImportStudentRecordDto, {
      profile_id: '00000000-0000-4000-8000-000000000001',
      admission_number: 'ADM-777',
      date_of_birth: '2012-03-04',
      gender: 'female',
      guardian_name: 'Halima',
      guardian_phone: '+2348000000000',
      guardian_email: 'h@example.org',
      guardian_relationship: 'mother',
    });
    const out = buildLegacyStudentCreateDto(
      dto,
      'Amina',
      'ADM-777',
      '2026-01-10',
    );
    expect(out.first_name).toBe('Amina');
    expect(out.last_name).toBeNull();
  });

  it('displays a single-part name without "null" or a trailing space', () => {
    expect(formatStudentName('Madonna', null)).toBe('Madonna');
    expect(formatStudentName('Amina', 'Bello')).toBe('Amina Bello');
    expect(formatStudentName(null, null)).toBe('');
  });
});
