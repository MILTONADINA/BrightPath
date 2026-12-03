import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateStudentWithProfileDto } from './create-student-with-profile.dto';

// R-input-validation: guardians.phone_primary is VarChar(20) and
// student_guardians.relationship is VarChar(50). The flat CSV-import DTO is the
// only ValidationPipe-guarded gate before StudentsCreateWithProfileService hands
// a raw CreateStudentDto straight to StudentsService.create (never re-validated),
// so an over-long phone/relationship used to surface as a Postgres 22001 → 500.
// These @MaxLength guards turn that into a clean 400.
describe('CreateStudentWithProfileDto', () => {
  const base = {
    p_full_name: 'Ada Lovelace',
    p_date_of_birth: null,
    p_gender: 'female',
    p_admission_number: 'ADM-001',
    p_admission_date: '2026-01-10',
    p_guardian_name: 'Anne Byron',
    p_guardian_phone: '+254711222333',
    p_guardian_email: '',
    p_guardian_relationship: 'mother',
    p_medical_info: null,
  };

  async function errorsFor(overrides: Record<string, unknown>) {
    const dto = plainToInstance(CreateStudentWithProfileDto, {
      ...base,
      ...overrides,
    });
    return validate(dto);
  }

  // The global ValidationPipe (app-setup.ts) runs whitelist + forbidNonWhitelisted.
  async function globalPipeErrorsFor(body: Record<string, unknown>) {
    const dto = plainToInstance(CreateStudentWithProfileDto, body);
    return validate(dto, { whitelist: true, forbidNonWhitelisted: true });
  }

  it('accepts a well-formed row', async () => {
    expect(await errorsFor({})).toHaveLength(0);
  });

  it('rejects a guardian phone longer than VarChar(20)', async () => {
    const errors = await errorsFor({ p_guardian_phone: '1'.repeat(21) });
    const e = errors.find((x) => x.property === 'p_guardian_phone');
    expect(e?.constraints?.maxLength).toBeDefined();
  });

  it('accepts a guardian phone of exactly 20 chars', async () => {
    const errors = await errorsFor({ p_guardian_phone: '1'.repeat(20) });
    expect(
      errors.find((x) => x.property === 'p_guardian_phone'),
    ).toBeUndefined();
  });

  it('rejects a guardian relationship longer than VarChar(50)', async () => {
    const errors = await errorsFor({
      p_guardian_relationship: 'x'.repeat(51),
    });
    const e = errors.find((x) => x.property === 'p_guardian_relationship');
    expect(e?.constraints?.maxLength).toBeDefined();
  });

  it('ledger students-22: the global pipe refuses a body carrying p_email with 400', async () => {
    const errors = await globalPipeErrorsFor({
      ...base,
      p_email: 'learner@example.test',
    });
    const e = errors.find((x) => x.property === 'p_email');
    expect(e?.constraints?.whitelistValidation).toBeDefined();
  });

  it('ledger students-22: the global pipe refuses a body carrying p_phone with 400', async () => {
    const errors = await globalPipeErrorsFor({
      ...base,
      p_phone: '+254711000000',
    });
    const e = errors.find((x) => x.property === 'p_phone');
    expect(e?.constraints?.whitelistValidation).toBeDefined();
  });

  it('ledger students-22: a body without p_email or p_phone passes the global pipe', async () => {
    expect(await globalPipeErrorsFor({ ...base })).toHaveLength(0);
  });
});
