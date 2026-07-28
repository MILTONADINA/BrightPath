import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  CreateHearingDto,
  UpdateHearingDto,
  DisciplinaryCreateIncidentDto,
  CreateActionDto,
  CreateSanctionDto,
} from './disciplinary.dto';

const STUDENT = '11111111-1111-4111-8111-111111111111';
const INCIDENT = '550e8400-e29b-41d4-a716-446655440000';

function propsWithErrors<T extends object>(dto: T) {
  return validate(dto).then((errors) => errors.map((e) => e.property));
}

const validBase = {
  incident_id: '550e8400-e29b-41d4-a716-446655440000',
  hearing_date: '2026-06-03T10:00:00.000Z',
  decision: 'pending',
};

describe('CreateHearingDto panel_members', () => {
  it('should pass with a valid string array of panel members', async () => {
    const dto = plainToInstance(CreateHearingDto, {
      ...validBase,
      panel_members: ['Principal', 'HOD'],
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should pass with an empty panel_members array', async () => {
    const dto = plainToInstance(CreateHearingDto, {
      ...validBase,
      panel_members: [],
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should fail when panel_members is omitted (required, non-nullable column)', async () => {
    const dto = plainToInstance(CreateHearingDto, { ...validBase });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'panel_members')).toBe(true);
  });

  it('should fail when panel_members is not an array', async () => {
    const dto = plainToInstance(CreateHearingDto, {
      ...validBase,
      panel_members: { role: 'Principal' },
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'panel_members')).toBe(true);
  });

  it('should fail when panel_members contains non-string entries', async () => {
    const dto = plainToInstance(CreateHearingDto, {
      ...validBase,
      panel_members: ['Principal', 42],
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'panel_members')).toBe(true);
  });

  it('should fail when panel_members exceeds 50 entries', async () => {
    const dto = plainToInstance(CreateHearingDto, {
      ...validBase,
      panel_members: Array.from({ length: 51 }, (_, i) => `Member ${i}`),
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'panel_members')).toBe(true);
  });

  it('should fail when a panel member name exceeds 200 characters', async () => {
    const dto = plainToInstance(CreateHearingDto, {
      ...validBase,
      panel_members: ['a'.repeat(201)],
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'panel_members')).toBe(true);
  });
});

describe('UpdateHearingDto panel_members', () => {
  it('should pass with a valid string array', async () => {
    const dto = plainToInstance(UpdateHearingDto, {
      panel_members: ['Principal'],
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should pass when panel_members is omitted (optional)', async () => {
    const dto = plainToInstance(UpdateHearingDto, {});
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should fail when panel_members is not an array', async () => {
    const dto = plainToInstance(UpdateHearingDto, {
      panel_members: 'Principal',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'panel_members')).toBe(true);
  });
});

// R34-01 sibling: bound the free-text fields persisted on disciplinary records.
describe('disciplinary free-text @MaxLength bounds', () => {
  const incidentBase = {
    student_id: STUDENT,
    incident_type: 'fighting',
    description: 'A short description',
    severity: 'major',
    incident_date: '2026-06-14T10:00:00.000Z',
  };

  it('accepts a valid incident', async () => {
    const dto = plainToInstance(DisciplinaryCreateIncidentDto, incidentBase);
    expect(await propsWithErrors(dto)).toEqual([]);
  });

  it('rejects an over-length incident description (>5000)', async () => {
    const dto = plainToInstance(DisciplinaryCreateIncidentDto, {
      ...incidentBase,
      description: 'a'.repeat(5001),
    });
    expect(await propsWithErrors(dto)).toContain('description');
  });

  it('rejects an over-length incident_type (>100)', async () => {
    const dto = plainToInstance(DisciplinaryCreateIncidentDto, {
      ...incidentBase,
      incident_type: 'a'.repeat(101),
    });
    expect(await propsWithErrors(dto)).toContain('incident_type');
  });

  it('rejects over-length witnesses (>5000)', async () => {
    const dto = plainToInstance(DisciplinaryCreateIncidentDto, {
      ...incidentBase,
      witnesses: 'a'.repeat(5001),
    });
    expect(await propsWithErrors(dto)).toContain('witnesses');
  });

  it('rejects over-length action notes (>5000)', async () => {
    const dto = plainToInstance(CreateActionDto, {
      incident_id: INCIDENT,
      action_type: 'detention',
      action_date: '2026-06-14',
      notes: 'a'.repeat(5001),
    });
    expect(await propsWithErrors(dto)).toContain('notes');
  });

  it('rejects over-length sanction conditions (>5000)', async () => {
    const dto = plainToInstance(CreateSanctionDto, {
      incident_id: INCIDENT,
      student_id: STUDENT,
      sanction_type: 'suspension',
      start_date: '2026-06-14',
      conditions: 'a'.repeat(5001),
    });
    expect(await propsWithErrors(dto)).toContain('conditions');
  });
});
