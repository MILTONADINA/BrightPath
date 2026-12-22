import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  CreateMedicalRecordDto,
  BloodGroup,
  Genotype,
  ImmunizationRecord,
} from './create-medical-record.dto';
import type { ValidationError } from 'class-validator';

/** The exact constraint names one property failed (empty when it passed). */
function constraintKeys(errors: ValidationError[], property: string) {
  return Object.keys(
    errors.find((e) => e.property === property)?.constraints ?? {},
  );
}

describe('CreateMedicalRecordDto', () => {
  it('should pass with valid data', async () => {
    const dto = plainToInstance(CreateMedicalRecordDto, {
      tenant_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      student_id: 'b2c3d4e5-f6a7-8901-bcde-f12345678901',
      blood_group: BloodGroup.O_POSITIVE,
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('passes when tenant_id is omitted (server-injected)', async () => {
    // tenant_id is stamped server-side from the caller's JWT — the client never
    // sends it, so an omitted value must validate cleanly (no @IsUUID 400).
    const dto = plainToInstance(CreateMedicalRecordDto, {
      student_id: 'b2c3d4e5-f6a7-8901-bcde-f12345678901',
      blood_group: BloodGroup.O_POSITIVE,
    });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'tenant_id')).toHaveLength(0);
  });

  it('should validate optional fields', async () => {
    const { plainToInstance } = require('class-transformer');
    const { validate } = require('class-validator');
    const { CreateMedicalRecordDto } = require('./create-medical-record.dto');
    const dto = plainToInstance(CreateMedicalRecordDto, {
      student_id: '550e8400-e29b-41d4-a716-446655440000',
      blood_group: 'A+',
    });
    expect(await validate(dto)).toEqual([]);
  });

  it('rejects an invalid blood_group enum', async () => {
    const dto = plainToInstance(CreateMedicalRecordDto, {
      tenant_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      student_id: 'b2c3d4e5-f6a7-8901-bcde-f12345678901',
      blood_group: 'Z+',
    });
    const errors = await validate(dto);
    expect(constraintKeys(errors, 'blood_group')).toContain('isEnum');
  });

  it('accepts a valid genotype', async () => {
    const dto = plainToInstance(CreateMedicalRecordDto, {
      tenant_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      student_id: 'b2c3d4e5-f6a7-8901-bcde-f12345678901',
      genotype: Genotype.AA,
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('cascades validation into immunization_status records', async () => {
    const dto = plainToInstance(CreateMedicalRecordDto, {
      tenant_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      student_id: 'b2c3d4e5-f6a7-8901-bcde-f12345678901',
      immunization_status: [{ vaccine: 123, date: '2025-01-01' }],
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('plain instantiation does not throw', () => {
    expect(() => new CreateMedicalRecordDto()).not.toThrow();
  });

  // R7-27: free-text PHI fields must be length-bounded (avoid multi-MB writes
  // to a PHI table). Each was previously @IsString()-only with no @MaxLength.
  it.each([
    'known_allergies',
    'current_medications',
    'medical_conditions',
    'disabilities',
    'special_dietary_requirements',
  ])('rejects an over-long %s (>2000 chars)', async (field) => {
    const dto = plainToInstance(CreateMedicalRecordDto, {
      tenant_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      student_id: 'b2c3d4e5-f6a7-8901-bcde-f12345678901',
      [field]: 'x'.repeat(2001),
    });
    const errors = await validate(dto);
    expect(constraintKeys(errors, field)).toEqual(['maxLength']);
  });

  it.each([
    'insurance_provider',
    'insurance_policy_number',
    'emergency_medical_contact',
  ])('rejects an over-long %s (>255 chars)', async (field) => {
    const dto = plainToInstance(CreateMedicalRecordDto, {
      tenant_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      student_id: 'b2c3d4e5-f6a7-8901-bcde-f12345678901',
      [field]: 'x'.repeat(256),
    });
    const errors = await validate(dto);
    expect(constraintKeys(errors, field)).toEqual(['maxLength']);
  });

  it('rejects an immunization_status array over the 100-item cap', async () => {
    const dto = plainToInstance(CreateMedicalRecordDto, {
      tenant_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      student_id: 'b2c3d4e5-f6a7-8901-bcde-f12345678901',
      immunization_status: Array.from({ length: 101 }, () => ({
        vaccine: 'BCG',
        date: '2025-01-01',
      })),
    });
    const errors = await validate(dto);
    expect(constraintKeys(errors, 'immunization_status')).toEqual([
      'arrayMaxSize',
    ]);
  });

  it('accepts bounded free-text + a within-cap immunization array', async () => {
    const dto = plainToInstance(CreateMedicalRecordDto, {
      tenant_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      student_id: 'b2c3d4e5-f6a7-8901-bcde-f12345678901',
      known_allergies: 'x'.repeat(2000),
      insurance_provider: 'x'.repeat(255),
      immunization_status: Array.from({ length: 100 }, () => ({
        vaccine: 'BCG',
        date: '2025-01-01',
      })),
    });
    expect(await validate(dto)).toHaveLength(0);
  });
});

describe('ImmunizationRecord', () => {
  it('accepts valid record', async () => {
    const dto = plainToInstance(ImmunizationRecord, {
      vaccine: 'BCG',
      date: '2026-01-01',
      doses: 2,
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects missing vaccine', async () => {
    const dto = plainToInstance(ImmunizationRecord, { date: '2026-01-01' });
    const errors = await validate(dto);
    expect(constraintKeys(errors, 'vaccine')).toContain('isString');
  });

  // R7-27: the vaccine + date strings were unbounded @IsString()s.
  it('rejects an over-long vaccine name (>200 chars)', async () => {
    const dto = plainToInstance(ImmunizationRecord, {
      vaccine: 'x'.repeat(201),
      date: '2026-01-01',
    });
    const errors = await validate(dto);
    expect(constraintKeys(errors, 'vaccine')).toEqual(['maxLength']);
  });

  // R-input-validation: date is now an ISO-8601 date string, not a bounded
  // free-text @IsString — a non-date value must be rejected.
  it('rejects a non-ISO date string', async () => {
    const dto = plainToInstance(ImmunizationRecord, {
      vaccine: 'BCG',
      date: 'not-a-date',
    });
    const errors = await validate(dto);
    expect(constraintKeys(errors, 'date')).toContain('isDateString');
  });

  it('accepts an ISO-8601 date string', async () => {
    const dto = plainToInstance(ImmunizationRecord, {
      vaccine: 'BCG',
      date: '2025-01-15',
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'date')).toBeUndefined();
  });

  // doses is now an int bounded to [0, 20]; reject out-of-range and non-int.
  it('rejects doses above the cap (>20)', async () => {
    const dto = plainToInstance(ImmunizationRecord, {
      vaccine: 'BCG',
      date: '2026-01-01',
      doses: 21,
    });
    const errors = await validate(dto);
    expect(constraintKeys(errors, 'doses')).toEqual(['max']);
  });

  it('rejects a negative doses value', async () => {
    const dto = plainToInstance(ImmunizationRecord, {
      vaccine: 'BCG',
      date: '2026-01-01',
      doses: -1,
    });
    const errors = await validate(dto);
    expect(constraintKeys(errors, 'doses')).toEqual(['min']);
  });

  it('rejects a non-integer doses value', async () => {
    const dto = plainToInstance(ImmunizationRecord, {
      vaccine: 'BCG',
      date: '2026-01-01',
      doses: 2.5,
    });
    const errors = await validate(dto);
    expect(constraintKeys(errors, 'doses')).toEqual(['isInt']);
  });

  it('accepts a within-range integer doses value', async () => {
    const dto = plainToInstance(ImmunizationRecord, {
      vaccine: 'BCG',
      date: '2026-01-01',
      doses: 3,
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'doses')).toBeUndefined();
  });

  it('plain instantiation does not throw', () => {
    expect(() => new ImmunizationRecord()).not.toThrow();
  });
});

describe('BloodGroup enum', () => {
  it('exposes all 8 ABO+Rh combinations', () => {
    expect(Object.values(BloodGroup)).toEqual([
      'A+',
      'A-',
      'B+',
      'B-',
      'AB+',
      'AB-',
      'O+',
      'O-',
    ]);
  });
});

describe('Genotype enum', () => {
  it('exposes all 5 sickle-cell genotypes', () => {
    expect(Object.values(Genotype)).toEqual(['AA', 'AS', 'AC', 'SS', 'SC']);
  });
});
