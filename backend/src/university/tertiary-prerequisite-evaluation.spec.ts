import { Test } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { EvaluatePrerequisitesDto } from './dto/tertiary-prerequisite-evaluation.dto';
import { TertiaryPrerequisiteEvaluationController } from './tertiary-prerequisite-evaluation.controller';
import { UniversityPrerequisiteEvaluationService } from './university-prerequisite-evaluation.service';
import {
  DenyAllTertiaryCapabilityGrants,
  TertiaryCapabilityGrants,
} from './university-capability-grants';
import {
  buildTertiaryPrisma,
  type Tables,
} from './university-tertiary-prisma.spec-helper';
import { universityTestRequest } from './university-test-context.spec-helper';
import {
  achievementFact,
  waiverFact,
} from './university-qualification-facts.spec-helper';

/*
 * FR-006 / US-88.4 / BP-BLUEPRINT-0506-001: explainable prerequisite decisions
 * from immutable rule and achievement versions, through the real controller.
 */

const TENANT = 'tenant-1';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const OTHER_SCHOOL = '99999999-9999-4999-8999-999999999999';
const LEARNER = '33333333-3333-4333-8333-333333333333';
const OTHER_LEARNER = '44444444-4444-4444-8444-444444444444';
const evalIntent = (n: number) => `intent-prereq-${n}`;

const grantsOf = (...caps: string[]) => ({
  has: (_c: unknown, capability: string) =>
    Promise.resolve(caps.includes(capability)),
});

const evidence = (
  course: string,
  version: number,
  over: Record<string, unknown> = {},
) => ({
  tenant_id: TENANT,
  organization_id: SCHOOL,
  student_id: LEARNER,
  course_key: course,
  achievement_version: version,
  grade_state: 'published',
  passed: true,
  transfer_equivalency_id: null,
  transfer_corrected: false,
  ...over,
});

function fixture(): Tables {
  return {
    students: [
      {
        id: LEARNER,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        deleted_at: null,
      },
    ],
    tertiary_course_versions: [
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        course_key: 'MTH201',
        version: 1,
        prerequisites: ['MTH101'],
      },
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        course_key: 'MTH201',
        version: 2,
        prerequisites: ['MTH101', 'PHY101'],
      },
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        course_key: 'MTH101',
        version: 1,
        prerequisites: [],
      },
    ],
    tertiary_catalogue_publications: [
      { tenant_id: TENANT, organization_id: SCHOOL, publication_version: 4 },
    ],
    university_qualification_facts: [
      ...[evidence('MTH101', 1), evidence('PHY101', 1)].map(achievementFact),
    ],

    tertiary_prerequisite_decisions: [],
    audit_logs: [],
  };
}

async function setup(
  grants: unknown = grantsOf('TERTIARY_PREREQUISITE_EVALUATE'),
) {
  const tables = fixture();
  const moduleRef = await Test.createTestingModule({
    controllers: [TertiaryPrerequisiteEvaluationController],
    providers: [
      UniversityPrerequisiteEvaluationService,
      { provide: PrismaService, useValue: buildTertiaryPrisma(tables) },
      { provide: TertiaryCapabilityGrants, useValue: grants },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const controller = moduleRef.get(TertiaryPrerequisiteEvaluationController);
  const asRegistrar = (school: string | null = SCHOOL) =>
    universityTestRequest(TENANT, 'registrar-1', 'registrar', school);
  const body = (n: number, over: Record<string, unknown> = {}) =>
    ({
      intent_id: evalIntent(n),
      organization_id: SCHOOL,
      student_id: LEARNER,
      course_key: 'MTH201',
      catalogue_publication_version: 4,
      ...over,
    }) as EvaluatePrerequisitesDto;
  return { tables, controller, asRegistrar, body };
}

/** The published programmes that list MTH201; null names no programme record. */
function listCourse(tables: Tables, programmes: Array<string | null>) {
  Object.assign(tables.tertiary_catalogue_publications[0], {
    created_at: new Date('2026-12-01T00:00:00Z'),
    manifest: programmes.map((_, i) => ({
      kind: 'programme',
      id: `P${i}`,
      reviewed: true,
    })),
  });
  tables.tertiary_programme_versions = programmes.map((id, i) => ({
    id: `pv-${i}`,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    programme_key: `P${i}`,
    version: 1,
    academic_program_id: id,
    components: ['MTH201'],
    created_at: new Date('2026-11-01T00:00:00Z'),
  }));
}

async function refusal(promise: Promise<unknown>): Promise<string | undefined> {
  try {
    await promise;
  } catch (error) {
    return (error as { getResponse: () => { code?: string } }).getResponse()
      .code;
  }
  return undefined;
}

describe('FR-006 prerequisite decisions (BP-BLUEPRINT-0506-001)', () => {
  it('FR-006 met: every prerequisite of the latest course version has passed published evidence; the decision records rule and evidence', async () => {
    const { tables, controller, asRegistrar, body } = await setup();
    const result = await controller.evaluate(body(1), asRegistrar());
    expect(result).toMatchObject({
      status: 'evaluated',
      outcome: 'met',
      course_version: 2,
      catalogue_version: 4,
      live_catalogue_version: 4,
    });
    expect(result.decisions).toEqual([
      expect.objectContaining({
        course_key: 'MTH101',
        outcome: 'met',
        ruleVersion: 2,
        catalogueVersion: 4,
        evidence: [{ courseCode: 'MTH101', achievementVersion: 1 }],
      }),
      expect.objectContaining({
        course_key: 'PHY101',
        outcome: 'met',
        ruleVersion: 2,
      }),
    ]);
    expect(tables.tertiary_prerequisite_decisions).toHaveLength(1);
    expect(tables.tertiary_prerequisite_decisions[0]).toMatchObject({
      outcome: 'met',
      course_version: 2,
    });
    expect(tables.audit_logs).toEqual([
      expect.objectContaining({
        action: 'tertiary.prerequisite.evaluated',
        school_id: SCHOOL,
      }),
    ]);
  });

  it('FR-006 the decision comes from the latest immutable achievement version, not a grade list', async () => {
    const { tables, controller, asRegistrar, body } = await setup();
    tables.university_qualification_facts.length = 0;
    tables.university_qualification_facts.push(
      ...[
        evidence('MTH101', 1, { passed: false }),
        evidence('MTH101', 2, { passed: true }),
        evidence('PHY101', 1, { passed: false }),
      ].map(achievementFact),
    );
    const result = await controller.evaluate(body(1), asRegistrar());
    expect(result.outcome).toBe('unmet');
    expect(result.decisions.map((d) => [d.course_key, d.outcome])).toEqual([
      ['MTH101', 'met'],
      ['PHY101', 'unmet'],
    ]);
    expect(result.decisions[0].evidence).toEqual([
      { courseCode: 'MTH101', achievementVersion: 2 },
    ]);
    expect(result.decisions[1].correction).toBe(
      'complete_the_prerequisite_or_request_a_waiver',
    );
    expect(tables.university_qualification_facts).toHaveLength(3);
  });

  it('FR-006 missing evidence is unmet; evidence of another learner or school is never used', async () => {
    const { tables, controller, asRegistrar, body } = await setup();
    tables.university_qualification_facts.length = 0;
    tables.university_qualification_facts.push(
      ...[
        evidence('MTH101', 1, { student_id: OTHER_LEARNER }),
        evidence('PHY101', 1, { organization_id: OTHER_SCHOOL }),
      ].map(achievementFact),
    );
    const result = await controller.evaluate(body(1), asRegistrar());
    expect(result.outcome).toBe('unmet');
    expect(result.decisions.every((d) => d.evidence.length === 0)).toBe(true);
  });

  it('FR-006 an approved waiver under the same rule version waives; a waiver under another rule version does not', async () => {
    const { tables, controller, asRegistrar, body } = await setup();
    tables.university_qualification_facts.length = 0;
    tables.university_qualification_facts.push(
      ...[evidence('MTH101', 1)].map(achievementFact),
    );
    const waiver = (version: number) => ({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      student_id: LEARNER,
      course_key: 'PHY101',
      rule_course_key: 'MTH201',
      programme_id: 'ap-maths',
      rule_version: version,
      approved: true,
      evidence_id: tables.university_qualification_facts[0].id,
    });
    listCourse(tables, ['ap-maths']);
    tables.university_qualification_facts.push(...[waiver(1)].map(waiverFact));
    expect(
      (await controller.evaluate(body(1), asRegistrar())).decisions[1].outcome,
    ).toBe('unmet');
    tables.university_qualification_facts.push(...[waiver(2)].map(waiverFact));
    const result = await controller.evaluate(body(2), asRegistrar());
    expect(result.decisions[1].outcome).toBe('waived');
    expect(result.outcome).toBe('met');
    // Withdrawing the record the waiver rests on lapses the waiver.
    tables.university_qualification_facts[0].state = 'revoked';
    const lapsed = await controller.evaluate(body(3), asRegistrar());
    expect(lapsed.decisions[1].outcome).toBe('unmet');
  });

  it.each([
    ['another course at the same rule version', 'PHY201', ['ap-maths']],
    [
      'one of the two programmes that list it',
      'MTH201',
      ['ap-maths', 'ap-other'],
    ],
    ['a programme that does not list it', 'MTH201', ['ap-other']],
    ['a course no published programme lists', 'MTH201', []],
    ['an older version naming no programme too', 'MTH201', ['ap-maths', null]],
  ])(
    'FR-006 a waiver recorded for %s never changes this decision',
    async (_name, ruleCourse, listedBy) => {
      const { tables, controller, asRegistrar, body } = await setup();
      tables.university_qualification_facts.length = 0;
      const passed = achievementFact(evidence('MTH101', 1));
      tables.university_qualification_facts.push(
        passed,
        waiverFact({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          student_id: LEARNER,
          course_key: 'PHY101',
          rule_course_key: ruleCourse,
          programme_id: 'ap-maths',
          rule_version: 2,
          evidence_id: passed.id,
        }),
      );
      listCourse(tables, listedBy);
      const result = await controller.evaluate(body(1), asRegistrar());
      expect(result.decisions[1].outcome).toBe('unmet');
      expect(result.outcome).toBe('unmet');
    },
  );

  it('FR-006 a waiver by each programme that lists the course waives', async () => {
    const { tables, controller, asRegistrar, body } = await setup();
    tables.university_qualification_facts.length = 0;
    const passed = achievementFact(evidence('MTH101', 1));
    const waived = (programme_id: string) =>
      waiverFact({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        student_id: LEARNER,
        course_key: 'PHY101',
        rule_course_key: 'MTH201',
        programme_id,
        rule_version: 2,
        evidence_id: passed.id,
      });
    tables.university_qualification_facts.push(
      passed,
      waived('ap-maths'),
      waived('ap-other'),
    );
    listCourse(tables, ['ap-maths', 'ap-other']);
    const result = await controller.evaluate(body(1), asRegistrar());
    expect(result.decisions[1].outcome).toBe('waived');
  });

  it('FR-006 an unpublished grade and a transfer equivalency corrected mid-evaluation give an appeal outcome with the exact evidence', async () => {
    const { tables, controller, asRegistrar, body } = await setup();
    tables.university_qualification_facts.length = 0;
    tables.university_qualification_facts.push(
      ...[
        evidence('MTH101', 1, { grade_state: 'unpublished' }),
        evidence('PHY101', 3, {
          transfer_equivalency_id: 'tx-77',
          transfer_corrected: true,
        }),
      ].map(achievementFact),
    );
    const result = await controller.evaluate(body(1), asRegistrar());
    expect(result.outcome).toBe('appeal_required');
    expect(result.decisions[1]).toMatchObject({
      outcome: 'appeal_required',
      correction: 'file_an_appeal_for_unpublished_or_corrected_evidence',
      evidence: [
        {
          courseCode: 'PHY101',
          achievementVersion: 3,
          transferEquivalencyId: 'tx-77',
        },
      ],
    });
  });

  it('FR-006 stale client catalogue data is a safe stale outcome with a correction and no evidence used', async () => {
    const { controller, asRegistrar, body } = await setup();
    const result = await controller.evaluate(
      body(1, { catalogue_publication_version: 3 }),
      asRegistrar(),
    );
    expect(result).toMatchObject({
      outcome: 'stale_catalogue',
      catalogue_version: 3,
      live_catalogue_version: 4,
    });
    expect(
      result.decisions.every(
        (d) =>
          d.correction === 're_read_the_catalogue_and_retry' &&
          d.evidence.length === 0,
      ),
    ).toBe(true);
  });

  it('FR-006 a course superseded by a new version is evaluated by its latest version; a course with no prerequisites is met', async () => {
    const { tables, controller, asRegistrar, body } = await setup();
    tables.tertiary_course_versions.push({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      course_key: 'MTH201',
      version: 3,
      prerequisites: [],
    });
    const result = await controller.evaluate(body(1), asRegistrar());
    expect(result).toMatchObject({
      outcome: 'met',
      course_version: 3,
      decisions: [],
    });
  });

  it('FR-006 replays the same intent, refuses a reused intent, an unknown subject, another school and the deny-all capability source', async () => {
    const { tables, controller, asRegistrar, body } = await setup();
    const first = await controller.evaluate(body(1), asRegistrar());
    const again = await controller.evaluate(body(1), asRegistrar());
    expect(again).toMatchObject({
      status: 'replayed',
      decision_id: first.decision_id,
      outcome: first.outcome,
    });
    expect(tables.tertiary_prerequisite_decisions).toHaveLength(1);
    expect(
      await refusal(
        controller.evaluate(body(1, { course_key: 'MTH101' }), asRegistrar()),
      ),
    ).toBe('INTENT_ID_REUSED');
    expect(
      await refusal(
        controller.evaluate(body(2, { course_key: 'NOPE101' }), asRegistrar()),
      ),
    ).toBe('PREREQUISITE_SUBJECT_NOT_FOUND');
    expect(
      await refusal(
        controller.evaluate(
          body(3, { organization_id: OTHER_SCHOOL }),
          asRegistrar(),
        ),
      ),
    ).toBe('PREREQUISITE_SCHOOL_SCOPE_REFUSED');
    const denied = await setup(new DenyAllTertiaryCapabilityGrants());
    expect(
      await refusal(
        denied.controller.evaluate(denied.body(1), denied.asRegistrar()),
      ),
    ).toBe('PREREQUISITE_EVALUATE_AUTHORITY_REFUSED');
    expect(denied.tables.tertiary_prerequisite_decisions).toHaveLength(0);
  });

  it('FR-006 DTO validation rejects a malformed evaluation', () => {
    const props = validateSync(
      plainToInstance(EvaluatePrerequisitesDto, {
        intent_id: '',
        student_id: 'x',
        course_key: '',
        catalogue_publication_version: -1,
      }),
    ).map((e) => e.property);
    expect(props).toEqual(
      expect.arrayContaining([
        'intent_id',
        'organization_id',
        'student_id',
        'course_key',
        'catalogue_publication_version',
      ]),
    );
  });
});
