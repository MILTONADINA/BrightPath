import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  CreateHearingDto,
  UpdateHearingDto,
  DisciplinaryCreateIncidentDto,
  UpdateIncidentDto,
  CreateActionDto,
  UpdateActionDto,
  RecordHearingOutcomeDto,
  CreateSanctionDto,
  UpdateSanctionDto,
  CreateCounselingSessionDto,
  UpdateCounselingSessionDto,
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

  it('rejects an over-length incident_type (>50)', async () => {
    const dto = plainToInstance(DisciplinaryCreateIncidentDto, {
      ...incidentBase,
      incident_type: 'a'.repeat(51),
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

type DtoConstructor = new () => object;

// INV-CONTRACT-007 / INV-VERIFY-013: these are all the DTO writers for the
// disciplinary classifier columns that are VARCHAR(50) in the applied schema.
// Feature 60 FR-003 removed the incident status, hearing decision and sanction
// status writers; NON_WRITERS below proves they stay removed.
const CLASSIFIER_WRITERS: ReadonlyArray<
  readonly [string, DtoConstructor, string]
> = [
  ['create incident type', DisciplinaryCreateIncidentDto, 'incident_type'],
  ['create incident severity', DisciplinaryCreateIncidentDto, 'severity'],
  ['update incident type', UpdateIncidentDto, 'incident_type'],
  ['update incident severity', UpdateIncidentDto, 'severity'],
  ['create action type', CreateActionDto, 'action_type'],
  ['update action type', UpdateActionDto, 'action_type'],
  ['record hearing decision', RecordHearingOutcomeDto, 'decision'],
  ['create sanction type', CreateSanctionDto, 'sanction_type'],
  ['update sanction type', UpdateSanctionDto, 'sanction_type'],
  ['create counseling type', CreateCounselingSessionDto, 'session_type'],
  ['create counseling status', CreateCounselingSessionDto, 'status'],
  ['update counseling type', UpdateCounselingSessionDto, 'session_type'],
  ['update counseling status', UpdateCounselingSessionDto, 'status'],
];

describe('disciplinary VARCHAR(50) classifier contracts', () => {
  it.each(CLASSIFIER_WRITERS)(
    '%s accepts 50 characters and rejects 51',
    async (_label, Dto, field) => {
      const errorsFor = async (length: number) =>
        (
          await validate(
            plainToInstance(Dto, {
              [field]: 'x'.repeat(length),
            }),
          )
        ).filter((error) => error.property === field);

      expect(await errorsFor(50)).toHaveLength(0);
      expect((await errorsFor(51))[0]?.constraints).toHaveProperty('maxLength');
    },
  );
});

// Feature 60 FR-003: case meaning (incident status, hearing decision, sanction
// status) moves only through the recorded outcome / decision operations. These
// former writers are no longer DTO properties, so the global whitelist +
// forbidNonWhitelisted pipe rejects a client that sends any of them.
const NON_WRITERS: ReadonlyArray<readonly [string, DtoConstructor, string]> = [
  ['update incident status', UpdateIncidentDto, 'status'],
  ['create hearing decision', CreateHearingDto, 'decision'],
  ['update hearing decision', UpdateHearingDto, 'decision'],
  ['create sanction status', CreateSanctionDto, 'status'],
  ['update sanction status', UpdateSanctionDto, 'status'],
];

describe('FR-003 retired status/finding writers', () => {
  it.each(NON_WRITERS)(
    '%s is refused by the whitelist pipe',
    async (_label, Dto, field) => {
      const errors = (
        await validate(plainToInstance(Dto, { [field]: 'x' }), {
          whitelist: true,
          forbidNonWhitelisted: true,
        })
      ).filter((error) => error.property === field);

      expect(errors).toHaveLength(1);
      expect(errors[0].constraints).toHaveProperty('whitelistValidation');
    },
  );
});
