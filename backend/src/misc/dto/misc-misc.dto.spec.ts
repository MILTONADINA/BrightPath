import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  CourseUnitImportRowDto,
  CreateTvetEquipmentDto,
  ImportCourseUnitsDto,
  LinkHouseholdStudentDto,
  LogEquipmentMaintenanceDto,
  MarkPhoneVerifiedDto,
  TvetEquipmentQueryDto,
} from './misc-misc.dto';

const UUID = '11111111-1111-4111-8111-111111111111';

describe('LinkHouseholdStudentDto', () => {
  it('passes with a valid uuid and rejects a bad one', async () => {
    expect(
      await validate(
        plainToInstance(LinkHouseholdStudentDto, { studentId: UUID }),
      ),
    ).toHaveLength(0);
    const bad = plainToInstance(LinkHouseholdStudentDto, { studentId: 'x' });
    expect((await validate(bad)).length).toBeGreaterThan(0);
  });
});

describe('LogEquipmentMaintenanceDto', () => {
  it('rejects an over-length note', async () => {
    const dto = plainToInstance(LogEquipmentMaintenanceDto, {
      notes: 'x'.repeat(2001),
    });
    expect((await validate(dto)).length).toBeGreaterThan(0);
  });
});

describe('CreateTvetEquipmentDto', () => {
  it('passes with required and optional fields', async () => {
    const dto = plainToInstance(CreateTvetEquipmentDto, {
      name: 'Lathe',
      asset_code: 'A1',
      workshop_id: UUID,
      status: 'operational',
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects a non-uuid workshop id', async () => {
    const dto = plainToInstance(CreateTvetEquipmentDto, {
      name: 'Lathe',
      asset_code: 'A1',
      workshop_id: 'nope',
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'workshop_id')).toBeDefined();
  });
});

describe('TvetEquipmentQueryDto', () => {
  it('accepts an empty query and rejects a bad workshop id', async () => {
    expect(
      await validate(plainToInstance(TvetEquipmentQueryDto, {})),
    ).toHaveLength(0);
    const bad = plainToInstance(TvetEquipmentQueryDto, { workshopId: 'x' });
    expect((await validate(bad)).length).toBeGreaterThan(0);
  });
});

describe('CourseUnitImportRowDto', () => {
  it('passes with required fields and optional numbers', async () => {
    const dto = plainToInstance(CourseUnitImportRowDto, {
      course_code: 'CS101',
      unit_code: 'U1',
      unit_name: 'Intro',
      credits: 3,
      order_number: 1,
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects negative credits', async () => {
    const dto = plainToInstance(CourseUnitImportRowDto, {
      course_code: 'CS101',
      unit_code: 'U1',
      unit_name: 'Intro',
      credits: -1,
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'credits')).toBeDefined();
  });
});

describe('ImportCourseUnitsDto', () => {
  it('validates nested rows via @Type', async () => {
    const dto = plainToInstance(ImportCourseUnitsDto, {
      units: [{ course_code: 'CS101', unit_code: 'U1', unit_name: 'Intro' }],
    });
    expect(dto.units[0]).toBeInstanceOf(CourseUnitImportRowDto);
    expect(await validate(dto)).toHaveLength(0);
  });

  it('reports nested validation errors', async () => {
    const dto = plainToInstance(ImportCourseUnitsDto, {
      units: [{ course_code: 123 }],
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'units')).toBeDefined();
  });

  // F-020: units array is bounded 1..500.
  it('rejects an empty units array (ArrayMinSize)', async () => {
    const dto = plainToInstance(ImportCourseUnitsDto, { units: [] });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'units')).toBeDefined();
  });

  it('rejects a units array above the 500 cap (ArrayMaxSize)', async () => {
    const units = Array.from({ length: 501 }, (_unused, i) => ({
      course_code: 'CS101',
      unit_code: `U${i}`,
      unit_name: 'Intro',
    }));
    const dto = plainToInstance(ImportCourseUnitsDto, { units });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'units')).toBeDefined();
  });

  it('accepts a units array at the boundary (500)', async () => {
    const units = Array.from({ length: 500 }, (_unused, i) => ({
      course_code: 'CS101',
      unit_code: `U${i}`,
      unit_name: 'Intro',
    }));
    const dto = plainToInstance(ImportCourseUnitsDto, { units });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'units')).toBeUndefined();
  });
});

describe('MarkPhoneVerifiedDto', () => {
  it('passes with a uuid and phone', async () => {
    const dto = plainToInstance(MarkPhoneVerifiedDto, {
      userId: UUID,
      phone: '+254700000000',
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects a non-uuid userId and an over-length phone', async () => {
    const dto = plainToInstance(MarkPhoneVerifiedDto, {
      userId: 'x',
      phone: '0'.repeat(21),
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'userId')).toBeDefined();
    expect(errors.find((e) => e.property === 'phone')).toBeDefined();
  });
});
