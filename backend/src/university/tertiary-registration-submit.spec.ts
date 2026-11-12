import { Test } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SubmitTertiaryRegistrationDto } from './dto/tertiary-registration-submit.dto';
import { TertiaryRegistrationSubmitController } from './tertiary-registration-submit.controller';
import { UniversityRegistrationSubmitService } from './university-registration-submit.service';
import { UniversityTertiaryRegistrationService } from './university-registration-commit.service';
import {
  buildTertiaryPrisma,
  type Tables,
} from './university-tertiary-prisma.spec-helper';
import { universityTestRequest } from './university-test-context.spec-helper';

/*
 * FR-003 / FR-004 / FR-005 / US-88.3 / BP-BLUEPRINT-0505-001: the validated
 * registration submit against one consistent snapshot, through the real
 * controller and services. The in-memory double rolls every write back when the
 * transaction throws, so each refusal is checked for zero writes.
 */

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';
const OTHER_SCHOOL = 'school-b';
const YEAR = 'year-1';
const LEARNER = 'learner-1';
const LEARNER_TWO = 'learner-2';
const OFF_A = 'off-a';
const OFF_B = 'off-b';
const submitIntent = (n: number) => `intent-submit-${n}`;

const offering = (
  id: string,
  code: string,
  over: Record<string, unknown> = {},
) => ({
  id,
  tenant_id: TENANT,
  academic_year_id: YEAR,
  semester: 1,
  is_active: true,
  organization_id: SCHOOL,
  max_enrollment: 2,
  courses: { course_code: code },
  ...over,
});

const evidence = (course: string, version = 1) => ({
  tenant_id: TENANT,
  organization_id: SCHOOL,
  student_id: LEARNER,
  course_key: course,
  achievement_version: version,
  grade_state: 'published',
  passed: true,
  transfer_equivalency_id: null,
  transfer_corrected: false,
});

function fixture(): Tables {
  return {
    students: [LEARNER, LEARNER_TWO].map((id) => ({
      id,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      current_status: 'active',
      deleted_at: null,
    })),
    semesters: [
      {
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
        load_limits: { credit: 10 },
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
        load_units: { credit: 3 },
      },
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        course_key: 'PHY201',
        version: 1,
        prerequisites: [],
        corequisites: [],
        load_units: { credit: 4 },
      },
    ],
    tertiary_achievement_evidence: [evidence('MTH101')],
    tertiary_prerequisite_waivers: [],
    tertiary_offering_publications: [
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        offering_id: OFF_A,
        slot_starts_at: new Date('2026-11-10T08:00:00Z'),
        slot_ends_at: new Date('2026-11-10T10:00:00Z'),
      },
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        offering_id: OFF_B,
        slot_starts_at: new Date('2026-11-10T10:00:00Z'),
        slot_ends_at: new Date('2026-11-10T12:00:00Z'),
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
  const prisma = buildTertiaryPrisma(tables);
  const moduleRef = await Test.createTestingModule({
    controllers: [TertiaryRegistrationSubmitController],
    providers: [
      UniversityRegistrationSubmitService,
      UniversityTertiaryRegistrationService,
      { provide: PrismaService, useValue: prisma },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const controller = moduleRef.get(TertiaryRegistrationSubmitController);
  const asRegistrar = (school: string | null = null) =>
    universityTestRequest(TENANT, 'registrar-1', 'registrar', school);
  const body = (n: number, over: Record<string, unknown> = {}) =>
    ({
      intent_id: submitIntent(n),
      student_id: LEARNER,
      academic_year_id: YEAR,
      semester: 1,
      base_version: 0,
      all_or_none: true,
      offering_ids: [OFF_A, OFF_B],
      validated_versions: { catalogue: 2, achievement: 1, timetable: 2 },
      ...over,
    }) as SubmitTertiaryRegistrationDto;
  return { tables, controller, asRegistrar, body };
}

type Harness = Awaited<ReturnType<typeof setup>>;

async function refusal(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    return (
      error as { getResponse: () => { code?: string; predicates?: string[] } }
    ).getResponse();
  }
  return undefined;
}

const writes = (h: Harness) =>
  h.tables.tertiary_registration_aggregates.length +
  h.tables.tertiary_course_reservations.length;

describe('FR-003 validated registration submit (BP-BLUEPRINT-0505-001)', () => {
  it('FR-003 commits one aggregate with a reservation per course when every predicate holds against the snapshot', async () => {
    const h = await setup();
    const result = await h.controller.submit(h.body(1), h.asRegistrar());
    expect(result).toMatchObject({
      status: 'committed',
      organization_id: SCHOOL,
    });
    expect(result.reservations.map((r) => r.offering_id).sort()).toEqual([
      OFF_A,
      OFF_B,
    ]);
    expect(h.tables.tertiary_registration_aggregates).toHaveLength(1);
    expect(h.tables.tertiary_course_reservations).toHaveLength(2);
  });

  it.each([
    [
      'membership',
      (h: Harness) => {
        h.tables.students[0].current_status = 'suspended';
      },
    ],
    [
      'window',
      (h: Harness) => {
        h.tables.semesters[0].add_drop_deadline = new Date('2020-02-01');
      },
    ],
    [
      'prerequisite',
      (h: Harness) => {
        h.tables.tertiary_achievement_evidence.length = 0;
      },
    ],
    [
      'corequisite',
      (h: Harness) => {
        h.tables.tertiary_course_versions[1].corequisites = ['CHM101'];
      },
    ],
    [
      'load',
      (h: Harness) => {
        h.tables.tertiary_registration_policies[0].load_limits = { credit: 6 };
      },
    ],
    [
      'timetable_collision',
      (h: Harness) => {
        h.tables.tertiary_offering_publications[1].slot_starts_at = new Date(
          '2026-11-10T09:00:00Z',
        );
      },
    ],
    [
      'authority',
      (h: Harness) => {
        h.tables.students[0].organization_id = OTHER_SCHOOL;
      },
    ],
  ] as const)(
    'FR-004 a failing %s predicate refuses before any reservation and restoring it restores the valid result',
    async (predicate, breakIt) => {
      const h = await setup();
      const snapshot = structuredClone(h.tables);
      breakIt(h);
      const refused = await refusal(
        h.controller.submit(h.body(1), h.asRegistrar()),
      );
      expect(refused?.code).toBe('REGISTRATION_PREDICATE_REFUSED');
      expect(refused?.predicates).toContain(predicate);
      expect(writes(h)).toBe(0);
      Object.assign(h.tables, snapshot);
      expect(
        await h.controller.submit(h.body(2), h.asRegistrar()),
      ).toMatchObject({ status: 'committed' });
    },
  );

  it('FR-004 a repeat of a course the learner already holds refuses as the repeat predicate', async () => {
    const h = await setup();
    await h.controller.submit(
      h.body(1, { offering_ids: [OFF_A] }),
      h.asRegistrar(),
    );
    const refused = await refusal(
      h.controller.submit(
        h.body(2, { offering_ids: [OFF_A], base_version: 1 }),
        h.asRegistrar(),
      ),
    );
    expect(refused?.predicates).toContain('repeat');
    expect(h.tables.tertiary_course_reservations).toHaveLength(1);
  });

  it('FR-004 a declared load kind with no unit on a course leaves the bound undecided and refuses', async () => {
    const h = await setup();
    h.tables.tertiary_course_versions[1].load_units = {};
    const refused = await refusal(
      h.controller.submit(h.body(1), h.asRegistrar()),
    );
    expect(refused?.predicates).toContain('load');
    expect(writes(h)).toBe(0);
  });

  it('FR-003 no registration policy version refuses with a coded error and writes nothing', async () => {
    const h = await setup();
    h.tables.tertiary_registration_policies.length = 0;
    expect(
      (await refusal(h.controller.submit(h.body(1), h.asRegistrar())))?.code,
    ).toBe('REGISTRATION_POLICY_UNCONFIGURED');
    expect(writes(h)).toBe(0);
  });

  it.each([
    ['catalogue', { catalogue: 1, achievement: 1, timetable: 2 }],
    ['achievement', { catalogue: 2, achievement: 0, timetable: 2 }],
    ['timetable', { catalogue: 2, achievement: 1, timetable: 1 }],
  ] as const)(
    'FR-005 a %s version changed between validation and commit is an explicit conflict with no reservation',
    async (_name, validated) => {
      const h = await setup();
      const refused = await refusal(
        h.controller.submit(
          h.body(1, { validated_versions: validated }),
          h.asRegistrar(),
        ),
      );
      expect(refused?.code).toBe('REGISTRATION_VERSION_CHANGED');
      expect(writes(h)).toBe(0);
    },
  );

  it('FR-005 a membership version changed since validation is an explicit conflict', async () => {
    const h = await setup();
    await h.controller.submit(
      h.body(1, { offering_ids: [OFF_A] }),
      h.asRegistrar(),
    );
    const refused = await refusal(
      h.controller.submit(
        h.body(2, { offering_ids: [OFF_B], base_version: 0 }),
        h.asRegistrar(),
      ),
    );
    expect(refused?.code).toBe('REGISTRATION_VERSION_CHANGED');
    expect(h.tables.tertiary_course_reservations).toHaveLength(1);
  });

  it('FR-005 two actors competing for the last seat commit exactly one result and the other gets a capacity conflict', async () => {
    const h = await setup();
    h.tables.course_offerings[0].max_enrollment = 1;
    const first = await h.controller.submit(
      h.body(1, { offering_ids: [OFF_A] }),
      h.asRegistrar(),
    );
    expect(first.status).toBe('committed');
    h.tables.tertiary_achievement_evidence.push({
      ...evidence('MTH101'),
      student_id: LEARNER_TWO,
    });
    const second = await refusal(
      h.controller.submit(
        h.body(2, {
          student_id: LEARNER_TWO,
          offering_ids: [OFF_A],
          validated_versions: { catalogue: 2, achievement: 1, timetable: 2 },
        }),
        h.asRegistrar(),
      ),
    );
    expect(second?.code).toBe('TERTIARY.REGISTRATION.CAPACITY_CONFLICT');
    expect(h.tables.tertiary_course_reservations).toHaveLength(1);
    expect(h.tables.tertiary_registration_aggregates).toHaveLength(1);
  });

  it('FR-005 replay of a committed intent returns the same aggregate without re-validating or a second reservation', async () => {
    const h = await setup();
    const first = await h.controller.submit(h.body(1), h.asRegistrar());
    h.tables.tertiary_registration_policies.length = 0;
    const again = await h.controller.submit(h.body(1), h.asRegistrar());
    expect(again).toMatchObject({
      status: 'replayed',
      aggregate_id: first.aggregate_id,
    });
    expect(h.tables.tertiary_course_reservations).toHaveLength(2);
  });

  it('FR-003 refuses a caller scoped to another school and an unknown learner', async () => {
    const h = await setup();
    expect(
      (
        await refusal(
          h.controller.submit(h.body(1), h.asRegistrar(OTHER_SCHOOL)),
        )
      )?.code,
    ).toBe('REGISTRATION_SCHOOL_SCOPE_REFUSED');
    expect(
      (
        await refusal(
          h.controller.submit(
            h.body(2, { student_id: 'nobody' }),
            h.asRegistrar(),
          ),
        )
      )?.code,
    ).toBe('STUDENT_NOT_FOUND');
    expect(writes(h)).toBe(0);
  });

  it('FR-003 DTO validation requires the validated versions', () => {
    const base = {
      intent_id: 'i',
      student_id: '11111111-1111-4111-8111-111111111111',
      academic_year_id: '22222222-2222-4222-8222-222222222222',
      semester: 1,
      base_version: 0,
      all_or_none: true,
      offering_ids: ['33333333-3333-4333-8333-333333333333'],
    };
    expect(
      validateSync(plainToInstance(SubmitTertiaryRegistrationDto, base)).map(
        (e) => e.property,
      ),
    ).toContain('validated_versions');
    expect(
      validateSync(
        plainToInstance(SubmitTertiaryRegistrationDto, {
          ...base,
          validated_versions: { catalogue: -1, achievement: 0, timetable: 0 },
        }),
      ),
    ).not.toHaveLength(0);
    expect(
      validateSync(
        plainToInstance(SubmitTertiaryRegistrationDto, {
          ...base,
          validated_versions: { catalogue: 1, achievement: 0, timetable: 0 },
        }),
      ),
    ).toHaveLength(0);
  });
});
