import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateImmunizationDto } from './create-immunization.dto';

const STUDENT = '11111111-1111-4111-8111-111111111111';

async function props(payload: Record<string, unknown>) {
  const dto = plainToInstance(CreateImmunizationDto, payload);
  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return errors.map((e) => e.property);
}

describe('CreateImmunizationDto', () => {
  const valid = {
    student_id: STUDENT,
    vaccine_name: 'MMR',
    administration_date: '2026-06-04',
  };

  it('accepts a minimal valid payload', async () => {
    expect(await props(valid)).toEqual([]);
  });

  it('accepts a full valid payload', async () => {
    expect(
      await props({
        ...valid,
        vaccine_code: 'MMR',
        dose_number: 2,
        next_dose_date: '2026-12-04',
        administered_by: 'Nurse Jane',
        clinic_facility: 'Main Clinic',
        batch_number: 'B-123',
        side_effects: 'None',
      }),
    ).toEqual([]);
  });

  it('requires student_id to be a UUID', async () => {
    expect(await props({ ...valid, student_id: 'nope' })).toContain(
      'student_id',
    );
  });

  it('requires a non-empty vaccine_name', async () => {
    expect(
      await props({ student_id: STUDENT, administration_date: '2026-06-04' }),
    ).toContain('vaccine_name');
    expect(await props({ ...valid, vaccine_name: '' })).toContain(
      'vaccine_name',
    );
  });

  it('requires a valid administration_date', async () => {
    expect(await props({ student_id: STUDENT, vaccine_name: 'MMR' })).toContain(
      'administration_date',
    );
    expect(
      await props({ ...valid, administration_date: '04-06-2026' }),
    ).toContain('administration_date');
  });

  it('rejects a non-ISO next_dose_date', async () => {
    expect(await props({ ...valid, next_dose_date: 'soon' })).toContain(
      'next_dose_date',
    );
  });

  it('rejects out-of-range dose_number', async () => {
    expect(await props({ ...valid, dose_number: 0 })).toContain('dose_number');
    expect(await props({ ...valid, dose_number: 99 })).toContain('dose_number');
  });

  it('rejects an over-long vaccine_code', async () => {
    expect(await props({ ...valid, vaccine_code: 'x'.repeat(51) })).toContain(
      'vaccine_code',
    );
  });

  it('rejects unknown (non-whitelisted) fields', async () => {
    expect(
      (await props({ ...valid, tenant_id: STUDENT, verified: true })).length,
    ).toBeGreaterThan(0);
  });
});
