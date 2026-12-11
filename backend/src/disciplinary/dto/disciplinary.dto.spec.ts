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
import { BrightPathValidationPipe } from '../../common/validation/brightpath-validation.pipe';
import { DisciplinaryController } from '../disciplinary.controller';
import { DisciplinaryService } from '../disciplinary.service';
import { DisciplinaryIncidentsService } from '../disciplinary-incidents.service';
import { ConductIntakeController } from '../conduct/conduct-intake.controller';
import { ConductIntakeService } from '../conduct/conduct-intake.service';
import {
  ACTOR as D4_ACTOR,
  ConductShapeDb,
  conductWorld as d4ConductWorld,
  INCIDENT as D4_INCIDENT,
  SCHOOL as D4_SCHOOL,
  shapeUuid as d4Uuid,
  STUDENT as D4_STUDENT,
  TENANT as D4_TENANT,
} from '../conduct/conduct-shape-db.spec-helper';
import { CreateConductAllegationDto } from './conduct-allegation.dto';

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

/**
 * Feature 60 PRODUCT-D4: the body goes through the global
 * BrightPathValidationPipe, then the real controller and service run against
 * the in-memory ConductShapeDb (conduct-shape-db.spec-helper.ts).
 */
const d4Pipe = new BrightPathValidationPipe();
const d4Body = <T>(metatype: new () => T, raw: object): Promise<T> =>
  d4Pipe.transform(raw, { type: 'body', metatype }) as Promise<T>;
const d4Req = (sub: string = D4_ACTOR, tenant = D4_TENANT) =>
  ({ user: { tenant_id: tenant, sub } }) as never;

/** Filters to-one `students` relation predicates (ConductShapeDb ignores them). */
function d4WithStudentRelation(db: ConductShapeDb): ConductShapeDb {
  type Row = Record<string, unknown>;
  type Delegate = Record<string, (a?: never) => Promise<unknown>>;
  const holds = (row: Row, where: Row): boolean =>
    Object.entries(where).every(([key, cond]) => {
      if (cond === null) return row[key] === null || row[key] === undefined;
      if (typeof cond !== 'object') return row[key] === cond;
      const c = cond as Row;
      return 'in' in c ? (c.in as unknown[]).includes(row[key]) : true;
    });
  const inLeaf = (row: Row, where: Row = {}) => {
    const cond = where.students as Row | undefined;
    if (!cond || row.student_id === undefined) return true;
    const student = db.rows('students').find((s) => s.id === row.student_id);
    return student !== undefined && holds(student, cond);
  };
  const self = db as unknown as { delegate: (table: string) => Delegate };
  const base = self.delegate.bind(db);
  self.delegate = (table: string) => {
    const d = base(table);
    const findMany = async (a: { where?: Row } = {}) =>
      ((await d.findMany(a as never)) as Row[]).filter((r) =>
        inLeaf(r, a.where),
      );
    return {
      ...d,
      findMany,
      findFirst: async (a: { where?: Row } = {}) =>
        (await findMany(a))[0] ?? null,
      updateMany: async (a: { where?: Row; data: Row }) => {
        const ids = (await findMany({ where: a.where })).map((r) => r.id);
        return d.updateMany({
          where: { id: { in: ids } },
          data: a.data,
        } as never);
      },
    } as Delegate;
  };
  return db;
}

describe('BP-BLUEPRINT-0736-001', () => {
  it('BP-BLUEPRINT-0736-AC-001: Distinct versioned records replace one mutable status', async () => {
    const db = d4WithStudentRelation(d4ConductWorld());
    const OTHER_TENANT = d4Uuid(400);
    const OTHER_SCHOOL = d4Uuid(401);
    const OTHER_ACTOR = d4Uuid(402);
    // A case with each fact on its own record, scoped to tenant and school.
    const scoped = {
      tenant_id: D4_TENANT,
      organization_id: D4_SCHOOL,
      behavior_incident_id: D4_INCIDENT,
    };
    const facts: Record<string, Record<string, unknown>> = {
      conduct_protective_measures: { ...scoped, action: 'supervised_contact' },
      conduct_investigations: { ...scoped, investigator_user_id: d4Uuid(403) },
      conduct_allegations: { ...scoped, learner_status: 'allegation' },
      conduct_custody_events: { ...scoped, seq: 1, kind: 'ingested' },
      conduct_hearing_allegation_decisions: {
        tenant_id: D4_TENANT,
        decision: 'substantiated',
      },
      disciplinary_sanctions: {
        tenant_id: D4_TENANT,
        incident_id: D4_INCIDENT,
        student_id: D4_STUDENT,
        sanction_type: 'warning',
        status: 'active',
      },
      conduct_appeals: { ...scoped, intent_id: d4Uuid(404) },
      conduct_appeal_decisions: { tenant_id: D4_TENANT, outcome: 'overturned' },
      conduct_restorations: { ...scoped, reason: 'Projection corrected' },
    };
    for (const [table, row] of Object.entries(facts)) db.seed(table, row);
    const snapshot = () =>
      JSON.stringify(Object.keys(facts).map((t) => db.rows(t)));
    const before = snapshot();
    const incident = db.rows('behavior_incidents')[0];
    incident.status = 'allegation';
    db.seed('user_roles', {
      user_id: OTHER_ACTOR,
      tenant_id: OTHER_TENANT,
      role: 'principal',
      organization_id: d4Uuid(405),
    });
    db.seed('user_roles', {
      user_id: OTHER_ACTOR,
      tenant_id: D4_TENANT,
      role: 'principal',
      organization_id: OTHER_SCHOOL,
    });
    const controller = new DisciplinaryController(
      new DisciplinaryService(
        new DisciplinaryIncidentsService(db.client()),
        {} as never,
        {} as never,
        {} as never,
      ),
    );

    // A contract carrying one mutable case status, finding or tenant is
    // rejected at the boundary.
    for (const collapsed of [
      { status: 'sanctioned' },
      { finding: 'responsible' },
      { appeal_status: 'overturned' },
    ]) {
      await expect(d4Body(UpdateIncidentDto, collapsed)).rejects.toMatchObject({
        code: 'VALIDATION.FIELD.UNKNOWN',
      });
    }
    await expect(
      d4Body(UpdateIncidentDto, { tenant_id: D4_TENANT }),
    ).rejects.toMatchObject({ code: 'VALIDATION.FIELD.AUTHORITY_REJECTED' });
    // A mutation from another tenant, and from another leaf, finds nothing.
    const edit = await d4Body(UpdateIncidentDto, { description: 'Edited' });
    await expect(
      controller.updateIncident(
        D4_INCIDENT,
        edit,
        d4Req(OTHER_ACTOR, OTHER_TENANT),
      ),
    ).rejects.toThrow('Incident not found');
    await expect(
      controller.updateIncident(D4_INCIDENT, edit, d4Req(OTHER_ACTOR)),
    ).rejects.toThrow('Incident not found');
    expect(incident.description).toBeUndefined();

    // An authorized edit changes descriptive fields only and is audited.
    const updated = await controller.updateIncident(D4_INCIDENT, edit, d4Req());
    expect(updated).toMatchObject({
      description: 'Edited',
      status: 'allegation',
    });
    expect(db.rows('audit_logs')).toEqual([
      expect.objectContaining({
        action: 'discipline.incident.updated',
        resource_id: D4_INCIDENT,
      }),
    ]);
    // Each fact keeps its own record and history; none was replaced.
    expect(snapshot()).toBe(before);
  });
});

const d4IntakeRaw = (n: number, over: Record<string, unknown> = {}) => ({
  intent_id: d4Uuid(n),
  student_id: D4_STUDENT,
  incident_type: 'assault',
  severity: 'major',
  narrative: 'Learner reported being hit behind the hall.',
  occurred_at: '2026-11-09T13:15:00+02:00',
  reported_at: '2026-11-09T15:00:00Z',
  school_time_zone: 'Africa/Nairobi',
  vocabulary_version: 'vocab-2026.1',
  policy_version: 'conduct-policy-7',
  reporter_contact_permitted: true,
  immediate_danger: false,
  ...over,
});

describe('BP-BLUEPRINT-0737-001', () => {
  it('BP-BLUEPRINT-0737-AC-001: Unsupported criminal or external labels are denied', async () => {
    const db = d4ConductWorld();
    const client = db.client();
    const controller = new ConductIntakeController(
      new ConductIntakeService(client),
      client,
      { check: async () => ({ allowed: true }) } as never,
    );
    const record = async (raw: object) =>
      controller.recordAllegation(
        await d4Body(CreateConductAllegationDto, raw),
        d4Req(),
        {} as never,
      );

    // The criminal label is denied: intake holds no referral authority.
    for (const label of ['criminal', 'Police', 'external_outcome']) {
      await expect(record(d4IntakeRaw(10, { label }))).rejects.toMatchObject({
        response: { code: 'LABEL_DENIED' },
      });
    }
    // External actors cannot be notified from intake: the claim is not part
    // of the contract, so an external referral needs its own authority.
    for (const extra of [
      { notify_external: true },
      { external_referral: 'police' },
      { referral_authority_id: d4Uuid(11) },
    ]) {
      await expect(
        d4Body(CreateConductAllegationDto, { ...d4IntakeRaw(12), ...extra }),
      ).rejects.toMatchObject({ code: 'VALIDATION.FIELD.UNKNOWN' });
    }
    expect(db.rows('conduct_allegations')).toHaveLength(0);

    // What was actually reported is retained with its provenance.
    const result = await record(
      d4IntakeRaw(13, { reporter_contact_permitted: false }),
    );
    expect(result).toMatchObject({
      learner_status: 'allegation',
      triage_status: 'screened',
    });
    const [stored] = db.rows('conduct_allegations');
    expect(stored).toMatchObject({
      narrative: 'Learner reported being hit behind the hall.',
      reporter_user_id: D4_ACTOR,
      reporter_contact_permitted: false,
      occurred_at_instant: new Date('2026-11-09T11:15:00.000Z'),
      reported_at_instant: new Date('2026-11-09T15:00:00.000Z'),
      school_time_zone: 'Africa/Nairobi',
      vocabulary_version: 'vocab-2026.1',
      policy_version: 'conduct-policy-7',
      triage_status: 'screened',
      organization_id: D4_SCHOOL,
      created_by: D4_ACTOR,
    });
    expect(stored).not.toHaveProperty('label');
    // The transition is attributable in the audit history.
    expect(db.rows('audit_logs')).toEqual([
      expect.objectContaining({
        action: 'conduct.allegation.recorded',
        resource_id: stored.id,
        user_id: D4_ACTOR,
      }),
    ]);
  });
});
