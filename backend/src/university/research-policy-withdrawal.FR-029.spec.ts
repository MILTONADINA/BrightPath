import { academicProgramme } from './academic-programme.spec-helper';
/**
 * Feature 77 FR-029: the academic gates apply only the publication in force in
 * the ledger. Policies go through the real HTTP routes; the gates are the real
 * services and helpers over the same stored rows.
 */
import { Test } from '@nestjs/testing';
import type { Type } from '@nestjs/common';
import {
  PERSON,
  SCHOOL,
  TENANT,
  type GrantWorld,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  approverWorld,
  atDay,
  post,
  sent,
  SECOND,
  PROGRAMME,
  publish,
  withdraw,
} from './research-policy-world.spec-helper';
import { values } from './examination-policies/policy-test.spec-helper';
import {
  publicationInForce,
  recordedPublication,
} from './examination-policies/published-policy.helper';
import { supervisionVerdict } from './research-supervisor-facts.helper';
import {
  capstoneAwardFor,
  capstonePresentationGate,
} from './university-research-capstone.helper';
import { UniversityResearchCapabilityService } from './university-research-capability.service';
import { UniversityResearchDecisionService } from './university-research-decision.service';
import { UniversityResearchDefenceService } from './university-research-defence.service';
import { UniversityResearchExaminerService } from './university-research-examiner.service';
import { currentExaminerRule } from './university-research-review-receipt.helper';
import { UniversityResearchSupervisionReadService } from './university-research-supervision-read.service';
import { universityTestContext } from './university-test-context.spec-helper';

jest.mock('../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn().mockResolvedValue({}),
}));

const PROJECT = '11111111-1111-4111-8111-111111111111';
const STUDENT = '22222222-2222-4222-8222-222222222222';
const SUPERVISOR = '33333333-3333-4333-8333-333333333333';
const EXAMINER = '44444444-4444-4444-8444-444444444444';
const MY_STAFF = '55555555-5555-4555-8555-555555555555';
const INTERVAL = '66666666-6666-4666-8666-666666666666';

const context = universityTestContext(TENANT, PERSON, 'teacher', SCHOOL);
const project = {
  id: PROJECT,
  tenantId: TENANT,
  organizationId: SCHOOL,
  studentId: STUDENT,
  supervisorId: SUPERVISOR,
  proposalVersion: 1,
  programId: PROGRAMME,
};
const scope = { tenant_id: TENANT, organization_id: SCHOOL };

let intent = 0;
const intentId = () =>
  `77000000-0000-4000-8000-${String(++intent).padStart(12, '0')}`;

/** A project of the programme, with the caller able to act on it. */
function research(built: GrantWorld) {
  built.rows('research_projects').push({
    id: PROJECT,
    tenant_id: TENANT,
    supervisor_id: SUPERVISOR,
    proposal_version: 1,
    academic_programs: academicProgramme(PROGRAMME, TENANT, SCHOOL),
    student_program_enrollments: {
      tenant_id: TENANT,
      student_id: STUDENT,
      program_id: PROGRAMME,
      programs: { tenant_id: TENANT, organization_id: SCHOOL },
    },
  });
  built
    .rows('staff')
    .push(
      { id: MY_STAFF, ...scope, user_id: PERSON, deleted_at: null },
      { id: EXAMINER, ...scope, user_id: STUDENT, deleted_at: null },
      { id: SUPERVISOR, ...scope, user_id: EXAMINER, deleted_at: null },
    );
  for (const capability of [
    'research.examiner.appoint',
    'research.supervisor.assign',
  ])
    built.rows('research_capability_grants').push({
      id: intentId(),
      ...scope,
      user_id: PERSON,
      capability,
      revoked_at: null,
      valid_from: new Date('2020-01-01T00:00:00Z'),
      valid_to: null,
    });
  built.rows('research_calendar_intervals').push({
    id: INTERVAL,
    tenant_id: TENANT,
    project_id: PROJECT,
    kind: 'defence',
    starts_at: new Date('2030-01-03T08:00:00Z'),
    ends_at: new Date('2030-01-03T10:00:00Z'),
    timezone: 'Africa/Lusaka',
    timezone_rule_version: '2026a',
  });
}

async function service<T>(built: GrantWorld, type: Type<T>): Promise<T> {
  const module = await Test.createTestingModule({
    providers: [
      type,
      UniversityResearchCapabilityService,
      { provide: PrismaService, useValue: built.db },
    ],
  }).compile();
  return module.get(type);
}

async function db(built: GrantWorld) {
  const module = await Test.createTestingModule({
    providers: [{ provide: PrismaService, useValue: built.db }],
  }).compile();
  return module.get(PrismaService);
}

function world(family: string) {
  atDay('2030-01-01');
  const built = approverWorld([family]);
  research(built);
  return built;
}

afterEach(() => jest.useRealTimers());

describe('a withdrawn publication stops at the gates', () => {
  it('supervision rules: assignment and capacity', async () => {
    const built = world('supervision_rules');
    const published = await publish(built, 'supervision_rules', '2030-01-02');
    const verdict = async () =>
      supervisionVerdict(
        await db(built),
        TENANT,
        project,
        {
          supervisor_id: SUPERVISOR,
          proposal_version: 1,
          intent_id: intentId(),
          role: 'supervisor',
          reason: 'review',
        },
        Date.now(),
      );
    const capacity = async () =>
      (await service(built, UniversityResearchSupervisionReadService)).capacity(
        context,
        PROJECT,
        { supervisor_id: SUPERVISOR },
      );

    atDay('2030-01-03');
    expect(await verdict()).not.toMatchObject({ code: 'RULE_NOT_CONFIGURED' });
    expect(await capacity()).toMatchObject({ state: 'WITHIN_CAPACITY' });

    await withdraw(built, 'supervision_rules', published.id, '2030-01-04');
    atDay('2030-01-05');
    expect(await verdict()).toMatchObject({ code: 'RULE_NOT_CONFIGURED' });
    expect(await capacity()).toMatchObject({ state: 'RULE_MISSING' });
  });

  it('examiner rules: appointment and review state', async () => {
    const built = world('examiner_rules');
    const published = await publish(built, 'examiner_rules', '2030-01-02');
    const appoint = async () =>
      (await service(built, UniversityResearchExaminerService)).appoint(
        context,
        PROJECT,
        { intent_id: intentId(), examiner_id: EXAMINER, external: false },
      );
    const rule = async () =>
      currentExaminerRule(await db(built), TENANT, project, new Date());

    atDay('2030-01-03');
    await expect(appoint()).resolves.toMatchObject({ external: false });
    expect(await rule()).toMatchObject({ version: 1 });

    await withdraw(built, 'examiner_rules', published.id, '2030-01-04');
    atDay('2030-01-05');
    await expect(appoint()).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'RESEARCH.RULE.NOT_CONFIGURED',
      }),
    });
    expect(await rule()).toEqual({ rule: null, version: null });
  });

  it('decision vocabularies: defence record and decision', async () => {
    const built = world('decision_vocabularies');
    const published = await publish(
      built,
      'decision_vocabularies',
      '2030-01-02',
    );
    built.rows('examiner_appointments').push({
      id: intentId(),
      ...scope,
      project_id: PROJECT,
      examiner_id: MY_STAFF,
      created_at: new Date(),
    });
    const record = async () =>
      (await service(built, UniversityResearchDefenceService)).record(
        context,
        PROJECT,
        {
          intent_id: intentId(),
          defence_interval_id: INTERVAL,
          attendance: 'attended',
          accommodation: 'none',
          vocabulary_version: published.id,
        },
      );

    atDay('2030-01-03');
    let defence = await record();
    const decide = async () =>
      (await service(built, UniversityResearchDecisionService)).issue(
        context,
        PROJECT,
        {
          intent_id: intentId(),
          defence_record_id: defence.id,
          label: 'institution-label',
          reasons: ['institution reason'],
        },
      );
    const replacement = await publish(
      built,
      'decision_vocabularies',
      '2030-01-04',
      {
        head: published.id,
        policy: { labels: ['new-label'] },
      },
    );
    atDay('2030-01-05');
    await expect(decide()).resolves.toMatchObject({
      vocabulary_version: published.id,
      label: 'institution-label',
    });

    await withdraw(
      built,
      'decision_vocabularies',
      replacement.id,
      '2030-01-06',
    );
    atDay('2030-01-07');
    const refused = {
      response: expect.objectContaining({
        code: 'RESEARCH.RULE.NOT_CONFIGURED',
      }),
    };
    await expect(record()).rejects.toMatchObject(refused);
    // An open defence still uses its recorded publication after withdrawal.
    const open = {
      ...built.rows('research_defence_records')[0],
      id: intentId(),
    };
    built.rows('research_defence_records').push(open);
    defence = { ...defence, id: open.id };
    await expect(decide()).resolves.toMatchObject({
      vocabulary_version: published.id,
    });
    // A projection without a publication in this school is not evidence.
    const event = built
      .rows('research_policy_events')
      .find((row) => row.id === published.id);
    if (event) event.organization_id = intentId();
    await expect(decide()).rejects.toMatchObject(refused);
  });

  it('capstone rules: presentation and award', async () => {
    const built = world('capstone_rules');
    const published = await publish(built, 'capstone_rules', '2030-01-02');
    const gate = async () =>
      capstonePresentationGate(await db(built), project, new Date());

    atDay('2030-01-03');
    expect(await gate()).toMatchObject({ code: 'CAPSTONE_AUTHORITY_MISSING' });

    await withdraw(built, 'capstone_rules', published.id, '2030-01-04');
    atDay('2030-01-05');
    expect(await gate()).toMatchObject({
      code: 'CAPSTONE_RULE_NOT_CONFIGURED',
    });
    expect(
      await capstoneAwardFor(await db(built), project, new Date(), true),
    ).toEqual({ ruleVersion: null, contributes: false });
  });
});

describe('what a newer publication leaves behind does not apply', () => {
  const nonCapstone = {
    classification: 'non_capstone',
    rationale: 'institution classification',
  };

  it('non_capstone in force: the earlier capstone rule no longer gates', async () => {
    const built = world('capstone_rules');
    const first = await publish(built, 'capstone_rules', '2030-01-02');
    atDay('2030-01-03');
    await publish(built, 'capstone_rules', '2030-01-04', {
      head: first.id,
      policy: nonCapstone,
    });
    atDay('2030-01-05');

    expect(
      await capstonePresentationGate(await db(built), project, new Date()),
    ).toEqual({ ok: true });
    expect(
      await capstoneAwardFor(await db(built), project, new Date(), true),
    ).toEqual({ ruleVersion: null, contributes: false });
  });

  it('an expired successor does not revive the rule it replaced', async () => {
    const built = world('examiner_rules');
    const first = await publish(built, 'examiner_rules', '2030-01-02');
    atDay('2030-01-03');
    await publish(built, 'examiner_rules', '2030-01-04', {
      head: first.id,
      to: '2030-01-06',
    });
    atDay('2030-01-07');

    expect(
      await currentExaminerRule(await db(built), TENANT, project, new Date()),
    ).toEqual({ rule: null, version: null });
  });

  it('a programme never given a capstone rule is not gated', async () => {
    const built = world('capstone_rules');
    expect(
      await capstonePresentationGate(await db(built), project, new Date()),
    ).toEqual({ ok: true });
  });
});

describe('nobody decides their own policy', () => {
  const family = 'examiner_rules';

  it('the drafter cannot publish the draft, holding every grant for it', async () => {
    const built = world(family);
    built.named('university.research_policy.draft');
    built.named('university.research_policy.publish');
    const draft = await post(
      built,
      `${family}/drafts`,
      { ...sent('2030-01-02'), values: values[family] },
      PERSON,
    );

    await expect(
      post(
        built,
        `${family}/publications`,
        { ...sent('2030-01-02'), draft_id: draft.id },
        PERSON,
      ),
    ).rejects.toThrow('RESEARCH.POLICY.SELF_APPROVAL');
    expect(built.rows('research_policy_events')).toHaveLength(1);
  });

  it('the publisher cannot withdraw their own publication', async () => {
    const built = world(family);
    const published = await publish(built, family, '2030-01-02');

    await expect(
      post(
        built,
        `${family}/withdrawals`,
        { ...sent('2030-01-04'), expected_head_id: published.id },
        SECOND,
      ),
    ).rejects.toThrow('RESEARCH.POLICY.SELF_APPROVAL');
    expect(built.rows('research_policy_events')).toHaveLength(2);
  });
});

describe('a publication dated ahead can be superseded', () => {
  const family = 'examiner_rules';
  const programme = {
    tenantId: TENANT,
    organizationId: SCHOOL,
    programId: PROGRAMME,
  };

  async function aheadDated() {
    const built = world(family);
    const first = await publish(built, family, '2030-01-02');
    const ahead = await publish(built, family, '2030-06-01', {
      head: first.id,
    });
    return { built, first, ahead };
  }

  const inForce = async (built: GrantWorld, day: string) =>
    publicationInForce(
      await db(built),
      programme,
      family,
      new Date(`${day}T00:00:00Z`),
    );

  it('by a later approved one effective sooner; history keeps both', async () => {
    const { built, first, ahead } = await aheadDated();

    const later = await publish(built, family, '2030-01-10', {
      head: ahead.id,
    });

    expect(await inForce(built, '2030-01-05')).toMatchObject({ id: first.id });
    expect(await inForce(built, '2030-01-11')).toMatchObject({ id: later.id });
    // The superseded date arrives: it still does not take force.
    expect(await inForce(built, '2030-06-02')).toMatchObject({ id: later.id });
    await expect(
      recordedPublication(await db(built), programme, family, ahead.id),
    ).resolves.toMatchObject({ id: ahead.id });
  });

  it('never by one that applies retroactively', async () => {
    const { built, ahead } = await aheadDated();
    const before = built.rows('research_policy_events').length;

    await expect(
      publish(built, family, '2029-12-31', { head: ahead.id }),
    ).rejects.toThrow('RESEARCH.POLICY.WINDOW_CONFLICT');
    expect(built.rows('research_policy_events')).toHaveLength(before);
  });

  it('a withdrawal cannot be dated before the publication it ends', async () => {
    const { built, ahead } = await aheadDated();

    await expect(
      withdraw(built, family, ahead.id, '2030-01-10'),
    ).rejects.toThrow('RESEARCH.POLICY.WINDOW_CONFLICT');
  });

  it('a withdrawal dated ahead is not superseded', async () => {
    const built = world(family);
    const first = await publish(built, family, '2030-01-02');
    const ending = await withdraw(built, family, first.id, '2030-06-01');

    await expect(
      publish(built, family, '2030-01-10', { head: ending.id }),
    ).rejects.toThrow('RESEARCH.POLICY.WINDOW_CONFLICT');
  });

  it('preserves the withdrawal floor even behind a newer publication', async () => {
    const built = world(family);
    const first = await publish(built, family, '2030-01-02');
    const ending = await withdraw(built, family, first.id, '2030-06-01');
    const future = await publish(built, family, '2030-08-01', {
      head: ending.id,
    });
    await expect(
      publish(built, family, '2030-05-01', { head: future.id }),
    ).rejects.toThrow(/422 .*WINDOW_CONFLICT/);
    expect(await inForce(built, '2030-06-02')).toBeNull();
    await publish(built, family, '2030-07-01', { head: future.id });
  });

  it('rejects a stale head with 409 before writing', async () => {
    const { built, first } = await aheadDated();
    await expect(
      publish(built, family, '2030-07-01', { head: first.id }),
    ).rejects.toThrow(/409 .*VERSION_CONFLICT/);
    expect(built.rows('research_policy_events')).toHaveLength(4);
  });

  it('requires the newest draft even on the same head', async () => {
    const built = world(family);
    built.named('university.research_policy.draft');
    built.named('university.research_policy.publish', { principal_id: SECOND });
    const draft = () =>
      post(
        built,
        `${family}/drafts`,
        {
          ...sent('2030-03-01'),
          values: values[family],
        },
        PERSON,
      );
    const first = await draft();
    await draft();
    await expect(
      post(
        built,
        `${family}/publications`,
        {
          ...sent('2030-03-01'),
          draft_id: first.id,
        },
        SECOND,
      ),
    ).rejects.toThrow(/409 .*DRAFT_REQUIRED/);
    expect(built.rows('research_policy_events')).toHaveLength(2);
  });
});
