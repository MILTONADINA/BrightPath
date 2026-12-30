/**
 * Feature 40 FR-016 (BP-UX-PLAIN-CONTENT-001): single-part names MUST remain
 * valid; at least one name part is required; an absent family name is never
 * fabricated.
 */
import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateStudentDto } from './create-student.dto';
import { UpdateStudentDto } from './update-student.dto';
import { CreateStudentWithProfileDto } from './create-student-with-profile.dto';
import {
  CreateDriverDto,
  UpdateDriverDto,
} from '../../transport/dto/transport.dto';
import {
  singlePartNameVerdict,
  splitFullName,
} from '../../common/ux/single-part-name.decorator';
import { buildLegacyStudentCreateDto } from '../legacy-student-import.helper';

async function nameErrors<T extends object>(cls: new () => T, plain: object) {
  const errors = await validate(plainToInstance(cls, plain) as object);
  return errors
    .filter((e) => e.constraints && 'singlePartName' in e.constraints)
    .map((e) => e.property);
}

describe('FR-016 single-part names (BP-UX-PLAIN-CONTENT-001)', () => {
  it('FR-016 a student with only a given name is valid; last_name is optional', async () => {
    expect(await nameErrors(CreateStudentDto, { first_name: 'Amina' })).toEqual(
      [],
    );
    const dto = plainToInstance(CreateStudentDto, { first_name: 'Amina' });
    expect(dto.last_name).toBeUndefined();
  });

  it('FR-016 a student with only a family name is valid', async () => {
    expect(
      await nameErrors(CreateStudentDto, {
        first_name: '',
        last_name: 'Wanjiru',
      }),
    ).toEqual([]);
  });

  it('FR-016 a student with no name part is refused on the given-name field', async () => {
    expect(await nameErrors(CreateStudentDto, { first_name: '   ' })).toEqual([
      'first_name',
    ]);
    expect(
      await nameErrors(CreateStudentDto, { first_name: '', last_name: ' ' }),
    ).toEqual(['first_name']);
  });

  it('FR-016 non-Latin single names are valid; control characters are not', () => {
    const opts = { mode: 'create' as const, given: 'g', family: 'f' };
    expect(singlePartNameVerdict({ g: 'ሰላም' }, opts).ok).toBe(true);
    expect(singlePartNameVerdict({ g: 'محمد' }, opts).ok).toBe(true);
    expect(singlePartNameVerdict({ g: 'A\u0007' }, opts).ok).toBe(false);
    expect(singlePartNameVerdict({ g: 'x'.repeat(101) }, opts).ok).toBe(false);
  });

  it('FR-016 update may clear the family part but never blank both parts', async () => {
    expect(await nameErrors(UpdateStudentDto, { last_name: '' })).toEqual([]);
    expect(await nameErrors(UpdateStudentDto, {})).toEqual([]);
    expect(
      await nameErrors(UpdateStudentDto, {
        first_name: '',
        last_name: 'Okafor',
      }),
    ).toEqual([]);
    const both = await nameErrors(UpdateStudentDto, {
      first_name: '',
      last_name: '',
    });
    expect(both).toContain('first_name');
    expect(await nameErrors(UpdateStudentDto, { first_name: '' })).toEqual([
      'first_name',
    ]);
  });

  it('FR-016 a single-token full name is valid and splits with an empty family part', async () => {
    expect(splitFullName('Amina')).toEqual({ given: 'Amina', family: '' });
    expect(splitFullName('Amina Njeri Wanjiru')).toEqual({
      given: 'Amina',
      family: 'Wanjiru',
    });
    expect(
      await nameErrors(CreateStudentWithProfileDto, { p_full_name: 'Amina' }),
    ).toEqual([]);
    expect(
      await nameErrors(CreateStudentWithProfileDto, { p_full_name: '   ' }),
    ).toEqual(['p_full_name']);
  });

  it('FR-016 legacy import never fabricates a surname from the admission number', () => {
    const dto = buildLegacyStudentCreateDto(
      { date_of_birth: '2015-01-01', gender: 'female' } as never,
      'Amina',
      'ADM-001',
      '2026-01-10',
    );
    expect(dto.first_name).toBe('Amina');
    expect(dto.last_name).toBe('');
  });

  it('FR-016 a driver with a single name is valid and defaults the family part to ""', async () => {
    expect(await nameErrors(CreateDriverDto, { first_name: 'Baraka' })).toEqual(
      [],
    );
    const dto = plainToInstance(CreateDriverDto, { first_name: 'Baraka' });
    expect(dto.last_name).toBe('');
    expect(await nameErrors(CreateDriverDto, { first_name: '' })).toEqual([
      'first_name',
    ]);
    expect(await nameErrors(UpdateDriverDto, { last_name: '' })).toEqual([]);
    expect(
      await nameErrors(UpdateDriverDto, { first_name: ' ', last_name: '' }),
    ).toContain('first_name');
  });
});
