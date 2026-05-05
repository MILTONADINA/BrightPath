import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  CreateMedicalRecordDto,
  BloodGroup,
  Genotype,
  ImmunizationRecord,
} from './create-medical-record.dto';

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

  it('should validate optional fields', async () => {
    const { plainToInstance } = require('class-transformer');
    const { validate } = require('class-validator');
    const { CreateMedicalRecordDto } = require('./create-medical-record.dto');
    const dto = plainToInstance(CreateMedicalRecordDto, {
      student_id: '550e8400-e29b-41d4-a716-446655440000',
      blood_group: 'A+',
    });
    await validate(dto);
  });

  it('rejects an invalid blood_group enum', async () => {
    const dto = plainToInstance(CreateMedicalRecordDto, {
      tenant_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      student_id: 'b2c3d4e5-f6a7-8901-bcde-f12345678901',
      blood_group: 'Z+',
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'blood_group')).toBeDefined();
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
    expect(errors.find((e) => e.property === 'vaccine')).toBeDefined();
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
