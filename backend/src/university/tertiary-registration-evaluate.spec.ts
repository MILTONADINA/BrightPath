import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { TertiaryRegistrationEvaluateController } from './tertiary-registration-evaluate.controller';
import { UniversityRegistrationEvaluateService } from './university-registration-evaluate.service';
import { UniversityRegistrationGrantGate } from './university-registration-grant.helper';
import { EvaluateTertiaryRegistrationDto } from './dto/tertiary-registration-evaluate.dto';
import {
  buildTertiaryPrisma,
  type Row,
  type Tables,
} from './university-tertiary-prisma.spec-helper';
import { universityTestRequest } from './university-test-context.spec-helper';

/*
 * FR-003 / FR-004 / US-88.3 / BP-BLUEPRINT-0505-001: evaluate reads the same live
 * sources the submit decides from, through the real controller and service. The
 * fixture is valid; each predicate source is mutated alone (it must refuse) and
 * then restored (the exact valid result must return). The fixture names its
 * actual load kinds (credit, contact) and its accommodation authority
 * ('disability_services_office') rather than assuming universal values.
 */

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';
const OTHER_SCHOOL = 'school-b';
const YEAR = 'year-1';
const LEARNER = '11111111-1111-4111-8111-111111111111';
const OTHER_LEARNER = '44444444-4444-4444-8444-444444444444';
const OFF_A = '22222222-2222-4222-8222-222222222222';
const OFF_B = '33333333-3333-4333-8333-333333333333';
const ACC = '55555555-5555-4555-8555-555555555555';
const AUTHORITY = 'disability_services_office';
const PERIOD = 'tertiary-2026-s1';
const FUTURE = new Date('2099-12-31T00:00:00Z');

const offering = (id: string, code: string) => ({
  id,
  tenant_id: TENANT,
  academic_year_id: YEAR,
  semester: 1,
  is_active: true,
  organization_id: SCHOOL,
  max_enrollment: 2,
  courses: { course_code: code },
});

const publication = (offeringId: string, start: string, end: string) => ({
  tenant_id: TENANT,
  organization_id: SCHOOL,
  offering_id: offeringId,
  period_key: PERIOD,
  period_version: 1,
  slot_starts_at: new Date(start),
  slot_ends_at: new Date(end),
});

function fixture(): Tables {
  return {
    students: [LEARNER, OTHER_LEARNER].map((id) => ({
      id,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      current_status: 'active',
      deleted_at: null,
    })),
    tertiary_semester_links: [
      { tenant_id: TENANT, organization_id: SCHOOL, semester_id: 'sem' },
    ],
    semesters: [
      {
        id: 'sem',
        tenant_id: TENANT,
        academic_year_id: YEAR,
        semester_number: 1,
        registration_start: new Date('2020-01-01'),
        add_drop_deadline: new Date('2099-12-31'),
      },
    ],
    course_offerings: [offering(OFF_A, 'MTH201'), offering(OFF_B, 'PHY201')],
    tertiary_registration_policies: [
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        version: 1,
        load_limits: { credit: 10, contact: 8 },
        accommodation_authority: AUTHORITY,
        effective_from: new Date('2020-01-01'),
      },
    ],
    tertiary_catalogue_publications: [
      { tenant_id: TENANT, organization_id: SCHOOL, publication_version: 2 },
    ],
    tertiary_course_versions: [
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        course_key: 'MTH201',
        version: 1,
        prerequisites: ['MTH101'],
        corequisites: [],
        load_units: { credit: 3, contact: 3 },
      },
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        course_key: 'PHY201',
        version: 1,
        prerequisites: [],
        corequisites: [],
        load_units: { credit: 4, contact: 4 },
      },
    ],
    tertiary_achievement_evidence: [
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        student_id: LEARNER,
        course_key: 'MTH101',
        achievement_version: 1,
        grade_state: 'published',
        passed: true,
        transfer_equivalency_id: null,
        transfer_corrected: false,
      },
    ],
    tertiary_prerequisite_waivers: [],
    tertiary_offering_publications: [
      publication(OFF_A, '2026-11-10T08:00:00Z', '2026-11-10T10:00:00Z'),
      publication(OFF_B, '2026-11-10T10:00:00Z', '2026-11-10T12:00:00Z'),
    ],
    tertiary_academic_period_versions: [
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        period_key: PERIOD,
        version: 1,
        timezone: 'Africa/Nairobi',
        registration_start: new Date('2020-01-01'),
        registration_end: new Date('2099-12-30'),
        add_drop_end: new Date('2099-12-31'),
      },
    ],
    tertiary_registration_accommodations: [
      {
        id: ACC,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        student_id: LEARNER,
        offering_id: OFF_A,
        policy_version: 1,
        authority: AUTHORITY,
        status: 'approved',
        approved_by: 'officer-1',
        approved_at: new Date('2026-01-01T00:00:00Z'),
        expires_at: FUTURE,
        consumed_aggregate_id: null,
      },
    ],
    tertiary_registration_aggregates: [],
    tertiary_registration_transitions: [],
    tertiary_course_reservations: [],
    audit_logs: [],
  };
}

async function setup() {
  const tables = fixture();
  const moduleRef = await Test.createTestingModule({
    controllers: [TertiaryRegistrationEvaluateController],
    providers: [
      UniversityRegistrationEvaluateService,
      { provide: PrismaService, useValue: buildTertiaryPrisma(tables) },
      // J071: the grant gate has its own route spec (submit.grant.http).
      {
        provide: UniversityRegistrationGrantGate,
        useValue: {
          require: () => Promise.resolve(),
          admit: () => Promise.resolve(),
        },
      },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const controller = moduleRef.get(TertiaryRegistrationEvaluateController);
  const evaluate = (
    over: Record<string, unknown> = {},
    request = universityTestRequest(TENANT, 'registrar-1', 'registrar'),
  ) =>
    controller.evaluateRegistration(
      plainToInstance(EvaluateTertiaryRegistrationDto, {
        student_id: LEARNER,
        academic_year_id: YEAR,
        semester: 1,
        offering_ids: [OFF_A, OFF_B],
        accommodations: [{ offering_id: OFF_A, accommodation_id: ACC }],
        ...over,
      }),
      request,
    );
  return { tables, evaluate };
}

type Harness = Awaited<ReturnType<typeof setup>>;
const first = (h: Harness, table: string): Row => h.tables[table][0];

async function refusalCode(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    return (error as { getResponse: () => { code?: string } }).getResponse()
      .code;
  }
  return undefined;
}

describe('FR-004 / US-88.3 evaluate from the live snapshot: each predicate mutated alone refuses, restoring restores', () => {
  it('US-88.3 the valid fixture evaluates eligible with no failing predicate and the live versions', async () => {
    const h = await setup();
    const result = await h.evaluate();
    expect(result.eligible).toBe(true);
    for (const o of result.offerings) expect(o.failing).toEqual([]);
    expect(result.validated_versions).toEqual({
      catalogue: 2,
      achievement: 1,
      timetable: 2,
    });
    expect(result.window).toEqual({
      open: true,
      source: 'period_version',
      period_key: PERIOD,
      period_version: 1,
    });
  });

  it.each([
    [
      'membership',
      (h: Harness) => (first(h, 'students').current_status = 'suspended'),
    ],
    [
      'window',
      (h: Harness) =>
        (first(h, 'tertiary_academic_period_versions').registration_end =
          new Date('2020-02-01')),
    ],
    [
      'prerequisite',
      (h: Harness) => (h.tables.tertiary_achievement_evidence.length = 0),
    ],
    [
      'corequisite',
      (h: Harness) =>
        (h.tables.tertiary_course_versions[1].corequisites = ['CHM101']),
    ],
    [
      'load',
      (h: Harness) =>
        (first(h, 'tertiary_registration_policies').load_limits = {
          credit: 10,
          contact: 6,
        }),
    ],
    [
      'timetable_collision',
      (h: Harness) =>
        (h.tables.tertiary_offering_publications[1].slot_starts_at = new Date(
          '2026-11-10T09:00:00Z',
        )),
    ],
    [
      'authority',
      (h: Harness) => (first(h, 'students').organization_id = OTHER_SCHOOL),
    ],
    [
      'repeat',
      (h: Harness) =>
        h.tables.tertiary_course_reservations.push({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          student_id: LEARNER,
          offering_id: OFF_A,
          outcome: 'reserved',
        }),
    ],
    [
      'accommodation',
      (h: Harness) =>
        (first(h, 'tertiary_registration_accommodations').expires_at = new Date(
          '2020-01-01T00:00:00Z',
        )),
    ],
  ] as const)(
    'FR-004 a failing %s predicate refuses and restoring the exact source restores the valid result',
    async (predicate, breakIt) => {
      const h = await setup();
      const valid = structuredClone(h.tables);
      breakIt(h);
      const broken = await h.evaluate();
      expect(broken.eligible).toBe(false);
      expect(broken.offerings.flatMap((o) => o.failing)).toContain(predicate);
      for (const k of Object.keys(h.tables)) delete h.tables[k];
      Object.assign(h.tables, structuredClone(valid));
      const restored = await h.evaluate();
      expect(restored.eligible).toBe(true);
      expect(restored.offerings.flatMap((o) => o.failing)).toEqual([]);
    },
  );
});

describe('FR-004 stale or unauthorised accommodation refuses only the claimed offering', () => {
  it.each([
    ['expired (stale)', { expires_at: new Date('2020-01-01T00:00:00Z') }],
    ['consumed (stale)', { consumed_aggregate_id: 'aggregate-9' }],
    ['revoked (stale)', { status: 'revoked' }],
    [
      'pending (stale)',
      { status: 'pending', approved_by: null, approved_at: null },
    ],
    [
      'approved by another authority (unauthorised)',
      { authority: 'class_teacher' },
    ],
    ['bound to another offering', { offering_id: OFF_B }],
    ['bound to another learner', { student_id: OTHER_LEARNER }],
    ['bound to another school', { organization_id: OTHER_SCHOOL }],
  ] as const)(
    'FR-004 an accommodation %s refuses the accommodation predicate',
    async (_name, change) => {
      const h = await setup();
      Object.assign(first(h, 'tertiary_registration_accommodations'), change);
      const result = await h.evaluate();
      const a = result.offerings.find((o) => o.offering_id === OFF_A);
      const b = result.offerings.find((o) => o.offering_id === OFF_B);
      expect(a?.failing).toEqual(['accommodation']);
      expect(b?.failing).toEqual([]);
    },
  );

  it('FR-004 a policy that names no accommodation authority refuses every claim (unauthorised)', async () => {
    const h = await setup();
    first(h, 'tertiary_registration_policies').accommodation_authority = null;
    const a = (await h.evaluate()).offerings.find(
      (o) => o.offering_id === OFF_A,
    );
    expect(a?.failing).toEqual(['accommodation']);
  });

  it('FR-004 an accommodation approved under a superseded policy version is stale', async () => {
    const h = await setup();
    h.tables.tertiary_registration_policies.push({
      ...first(h, 'tertiary_registration_policies'),
      version: 2,
      effective_from: new Date('2021-01-01'),
    });
    const a = (await h.evaluate()).offerings.find(
      (o) => o.offering_id === OFF_A,
    );
    expect(a?.failing).toEqual(['accommodation']);
  });

  it('FR-004 two claims for one offering refuse; no claim requires no accommodation', async () => {
    const h = await setup();
    const doubled = await h.evaluate({
      accommodations: [
        { offering_id: OFF_A, accommodation_id: ACC },
        { offering_id: OFF_A, accommodation_id: ACC },
      ],
    });
    expect(
      doubled.offerings.find((o) => o.offering_id === OFF_A)?.failing,
    ).toEqual(['accommodation']);
    first(h, 'tertiary_registration_accommodations').status = 'revoked';
    expect((await h.evaluate({ accommodations: undefined })).eligible).toBe(
      true,
    );
  });

  it('FR-004 a claim naming an offering that is not requested is a coded refusal', async () => {
    const h = await setup();
    expect(
      await refusalCode(
        h.evaluate({
          offering_ids: [OFF_B],
          accommodations: [{ offering_id: OFF_A, accommodation_id: ACC }],
        }),
      ),
    ).toBe('REGISTRATION_ACCOMMODATION_CLAIM_UNBOUND');
  });
});

describe('FR-003 effective window and explicit scope on evaluate', () => {
  it('FR-003 published offerings are judged by their period version, not the legacy semester', async () => {
    const h = await setup();
    first(h, 'semesters').add_drop_deadline = new Date('2020-02-01');
    const result = await h.evaluate();
    expect(result.window.source).toBe('period_version');
    expect(result.eligible).toBe(true);
  });

  it('FR-003 offerings bound to different period versions keep the window closed', async () => {
    const h = await setup();
    h.tables.tertiary_offering_publications[1].period_version = 2;
    const result = await h.evaluate();
    expect(result.window).toMatchObject({ open: false, period_key: null });
    expect(result.offerings.flatMap((o) => o.failing)).toContain('window');
  });

  it('FR-003 with no published offering the legacy semester window decides', async () => {
    const h = await setup();
    h.tables.tertiary_offering_publications.length = 0;
    expect((await h.evaluate()).window).toEqual({
      open: true,
      source: 'semester',
      period_key: null,
      period_version: null,
    });
    first(h, 'semesters').add_drop_deadline = new Date('2020-02-01');
    const closed = await h.evaluate();
    expect(closed.window).toMatchObject({ open: false, source: 'semester' });
    expect(closed.offerings.flatMap((o) => o.failing)).toContain('window');
  });

  it('FR-003 no registration policy version is a coded refusal', async () => {
    const h = await setup();
    h.tables.tertiary_registration_policies.length = 0;
    expect(await refusalCode(h.evaluate())).toBe(
      'REGISTRATION_POLICY_UNCONFIGURED',
    );
  });

  it('FR-003 refuses an offering outside the actor school scope', async () => {
    const h = await setup();
    await expect(
      h.evaluate(
        {},
        universityTestRequest(TENANT, 'registrar-1', 'registrar', 'school-z'),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('FR-003 reads a learner from another tenant as not found', async () => {
    const h = await setup();
    await expect(
      h.evaluate(
        {},
        universityTestRequest('tenant-2', 'registrar-1', 'registrar'),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('FR-004 is read-only: evaluation creates, reserves and consumes nothing', async () => {
    const h = await setup();
    const before = JSON.stringify(h.tables);
    await h.evaluate();
    expect(JSON.stringify(h.tables)).toBe(before);
  });

  it('FR-003 rejects more than 20 offerings and a malformed accommodation claim at the DTO boundary', () => {
    const base = {
      student_id: LEARNER,
      academic_year_id: '66666666-6666-4666-8666-666666666666',
      semester: 1,
      offering_ids: [OFF_A],
    };
    const tooMany = plainToInstance(EvaluateTertiaryRegistrationDto, {
      ...base,
      offering_ids: Array.from(
        { length: 21 },
        (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
      ),
    });
    expect(validateSync(tooMany).length).toBeGreaterThan(0);
    const badClaim = plainToInstance(EvaluateTertiaryRegistrationDto, {
      ...base,
      accommodations: [{ offering_id: OFF_A, accommodation_id: 'nope' }],
    });
    expect(validateSync(badClaim).length).toBeGreaterThan(0);
    const ok = plainToInstance(EvaluateTertiaryRegistrationDto, {
      ...base,
      accommodations: [{ offering_id: OFF_A, accommodation_id: ACC }],
    });
    expect(validateSync(ok)).toHaveLength(0);
  });
});
