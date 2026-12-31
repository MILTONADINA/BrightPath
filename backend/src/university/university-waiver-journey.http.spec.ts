/**
 * Feature 88 J155, J156: from course drafts to a waived prerequisite through
 * the real routes, by people who hold stored grants and no role row. Real
 * module, guards and interceptors; Prisma is an in-memory double. Seeded, as
 * other jobs build them: the offered academic programme, the load kinds and
 * the learner's published result.
 */
import { Logger, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  PROGRAMME,
  ROOT,
  SCHOOL,
  SIBLING,
  STUDENT,
  TENANT,
  grant,
  nomination,
  qualificationApp,
  world,
  type Row,
} from './university-qualification-http.spec-helper';

const scope = { tenant_id: TENANT, organization_id: SCHOOL };
const person = (n: number) => `3000000${n}-0000-4000-8000-000000000003`;
const DRAFTER = person(1);
const PUBLISHER = person(2);
const EVALUATOR = person(3);
const NOMINEE = person(4);
const SECOND_NOMINEE = person(5);
const RESULT = '40000000-0000-4000-8000-000000000001';

let app: INestApplication;
let w: ReturnType<typeof world>;
beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());
afterEach(() => app.close());

const staff = (principal_id: string, capability?: string) => {
  w.accessGrants.rows.push(grant({ principal_id, role: 'teacher' }));
  if (capability)
    w.accessGrants.rows.push(grant({ principal_id, operations: [capability] }));
};

beforeEach(async () => {
  w = world(true);
  app = await qualificationApp(w);
  const { prisma } = w;
  staff(DRAFTER, 'CURRICULUM_EDIT');
  staff(PUBLISHER, 'tertiary.programme.publish');
  staff(EVALUATOR, 'TERTIARY_PREREQUISITE_EVALUATE');
  for (const principal_id of [NOMINEE, SECOND_NOMINEE]) {
    staff(principal_id);
    for (const family of ['achievement', 'prerequisite_waiver'] as const)
      w.accessGrants.rows.push(nomination(family, { principal_id }));
    prisma.session_reauth_proofs.rows.push({
      ...prisma.session_reauth_proofs.rows[0],
      user_id: principal_id,
    });
  }
  prisma.academic_programme_versions.rows.push({
    ...scope,
    id: 'published-programme',
    programme_id: PROGRAMME,
    version_no: 1,
    draft_id: 'programme-draft',
    effective_from: new Date(0),
  });
  prisma.academic_programme_drafts.rows.push({
    ...scope,
    id: 'programme-draft',
    is_offered: true,
    name: 'Computer Science',
    effective_from: new Date(0),
  });
  prisma.tertiary_registration_policies.rows.push({
    ...scope,
    version: 1,
    effective_from: new Date(0),
    load_limits: { credits: 30 },
  });
  prisma.students.rows.push({
    ...scope,
    id: STUDENT,
    profile_id: STUDENT,
    current_status: 'active',
    deleted_at: null,
  });
  prisma.learner_record_versions.rows.push({
    ...scope,
    id: RESULT,
    family: 'student-achievement',
    student_id: STUDENT,
    record_id: RESULT,
    record_version: 1,
    action: 'SET',
    publication: { ...scope, published_at: new Date(0) },
    achievement: { ...scope, title: 'Merit' },
  });
});

const post = (as: string, path: string, body: Row) => {
  w.person = as;
  return request(app.getHttpServer()).post(path).send(body);
};
const course = (as: string, course_key: string, prerequisites: string[]) =>
  post(as, '/tertiary/course-drafts/versions', {
    intent_id: `course-draft:${course_key}`,
    organization_id: SCHOOL,
    course_key,
    base_version: 0,
    prerequisites,
    load_units: { credits: 3 },
  });
const programme = (as: string, over: Row = {}) =>
  post(as, '/tertiary/programme-drafts/versions', {
    intent_id: 'programme-draft:CS',
    organization_id: SCHOOL,
    academic_program_id: PROGRAMME,
    programme_key: 'CS',
    base_version: 0,
    components: ['MATH', 'PHYS'],
    rule_provenance: ['Senate 12'],
    effective_from: '2026-01-01',
    ...over,
  });
const catalogue = (as: string) =>
  post(as, '/tertiary/catalogue-publications', {
    intent_id: 'catalogue-publication:1',
    organization_id: SCHOOL,
    items: [
      { kind: 'course', id: 'MATH', reviewed: true, depends_on: [] },
      { kind: 'course', id: 'PHYS', reviewed: true, depends_on: ['MATH'] },
      {
        kind: 'programme',
        id: 'CS',
        reviewed: true,
        depends_on: ['MATH', 'PHYS'],
      },
    ],
  });
const evaluate = (as: string, n: number) =>
  post(as, '/tertiary/prerequisite-evaluations', {
    intent_id: `prerequisite-evaluation:${n}`,
    organization_id: SCHOOL,
    student_id: STUDENT,
    course_key: 'PHYS',
    catalogue_publication_version: 1,
  });
const base = { reason: 'review', evidence: ['record'] };

async function policy(family: string, code: string) {
  const draft = await post(NOMINEE, `${ROOT}/${family}/drafts`, {
    ...base,
    intent_id: `${family}-draft`,
    programme_id: PROGRAMME,
    codes: [code],
    effective_from: '2020-01-01T00:00:00Z',
    effective_to: '2099-01-01T00:00:00Z',
  }).expect(200);
  await post(SECOND_NOMINEE, `${ROOT}/${family}/publications`, {
    ...base,
    intent_id: `${family}-publish`,
    draft_id: draft.body.id,
  }).expect(200);
}

it('drafts, publishes, evaluates, waives and evaluates again on stored grants alone', async () => {
  await course(DRAFTER, 'MATH', []).expect(200);
  await course(DRAFTER, 'PHYS', ['MATH']).expect(200);
  await programme(DRAFTER).expect(200);
  await catalogue(PUBLISHER).expect(200);
  const before = await evaluate(EVALUATOR, 1).expect(200);
  expect(before.body.outcome).toBe('unmet');

  await policy('achievement', 'EXPERIENCE');
  await policy('prerequisite_waiver', 'MATH');
  const decision = { ...base, programme_id: PROGRAMME, subject_id: STUDENT };
  const achievement = await post(SECOND_NOMINEE, `${ROOT}/achievement/facts`, {
    ...decision,
    intent_id: 'achievement-1',
    criterion: 'EXPERIENCE',
    state: 'accepted',
    effective_to: '2098-01-01T00:00:00Z',
    source_kind: 'published_result',
    source_id: RESULT,
    passed: true,
    grade_state: 'published',
  }).expect(200);
  w.person = SECOND_NOMINEE;
  const rules = await request(app.getHttpServer())
    .get(`${ROOT}/prerequisite_waiver/subjects?programme_id=${PROGRAMME}`)
    .expect(200);
  expect(rules.body.data).toMatchObject([
    { course_key: 'PHYS', prerequisites: ['MATH'] },
  ]);
  const waiver = await post(
    SECOND_NOMINEE,
    `${ROOT}/prerequisite_waiver/facts`,
    {
      ...decision,
      intent_id: 'waiver-1',
      criterion: 'MATH',
      state: 'accepted',
      effective_to: '2098-01-01T00:00:00Z',
      evidence_id: achievement.body.id,
      rule_id: rules.body.data[0].id,
    },
  ).expect(200);
  const after = await evaluate(EVALUATOR, 2).expect(200);
  expect(after.body.outcome).toBe('waived');

  await post(NOMINEE, `${ROOT}/prerequisite_waiver/facts`, {
    ...decision,
    intent_id: 'waiver-end',
    criterion: 'MATH',
    state: 'revoked',
    effective_to: '2098-01-01T00:00:00Z',
    supersedes_id: waiver.body.id,
  }).expect(200);
  expect((await evaluate(EVALUATOR, 3).expect(200)).body.outcome).toBe('unmet');
  expect(w.userRoles.rows).toHaveLength(0);
});

describe('what the screens pick from', () => {
  const get = (as: string, path: string, query: Row = {}) => {
    w.person = as;
    return request(app.getHttpServer())
      .get(`/tertiary/staff-choices/${path}`)
      .query({ organization_id: SCHOOL, ...query });
  };
  const OFFICER = person(6);
  const LECTURER = person(7);
  const OFFERING = '41000000-0000-4000-8000-000000000001';
  const TAKEN = '41000000-0000-4000-8000-000000000002';
  const authored = async () => {
    await course(DRAFTER, 'MATH', []).expect(200);
    await course(DRAFTER, 'PHYS', ['MATH']).expect(200);
    await programme(DRAFTER).expect(200);
  };

  it('gives the drafter the courses, programmes and load kinds with their versions', async () => {
    await authored();
    const list = async (kind: string) =>
      (await get(DRAFTER, 'drafts', { kind }).expect(200)).body.data as Row[];
    expect(await list('course')).toEqual([
      expect.objectContaining({ id: 'MATH', version: 1, depends_on: [] }),
      expect.objectContaining({ id: 'PHYS', version: 1, depends_on: ['MATH'] }),
    ]);
    expect(await list('programme')).toMatchObject([{ id: 'CS', version: 1 }]);
    expect(await list('academic_programme')).toEqual([
      expect.objectContaining({ id: PROGRAMME }),
    ]);
    expect(await list('load_kind')).toEqual([
      { id: 'credits', label: 'credits' },
    ]);
  });

  it('tells a publisher which drafts are their own, page by page', async () => {
    await authored();
    const seen: Row[] = [];
    let cursor: string | undefined;
    do {
      const page = await get(PUBLISHER, 'catalogue-items', {
        limit: 1,
        ...(cursor ? { cursor } : {}),
      }).expect(200);
      expect(page.body.data).toHaveLength(1);
      seen.push(...page.body.data);
      cursor = page.body.next_cursor ?? undefined;
    } while (cursor);
    expect(seen.map((c) => [c.kind, c.id, c.drafted_by_you])).toEqual([
      ['course', 'MATH', false],
      ['course', 'PHYS', false],
      ['programme', 'CS', false],
    ]);
    w.accessGrants.rows.push(
      grant({
        principal_id: DRAFTER,
        operations: ['tertiary.programme.publish'],
      }),
    );
    const own = await get(DRAFTER, 'catalogue-items').expect(200);
    expect((own.body.data as Row[]).every((c) => c.drafted_by_you)).toBe(true);
  });

  it('offers only what an offering publication accepts now', async () => {
    const { prisma } = w;
    staff(OFFICER, 'TERTIARY_OFFERING_CREATE');
    await authored();
    const list = async (kind: string, query: Row = {}) =>
      (await get(OFFICER, 'offerings', { kind, ...query }).expect(200)).body
        .data as Row[];
    expect(await list('programme')).toEqual([]);
    await catalogue(PUBLISHER).expect(200);
    expect(await list('programme')).toEqual([
      { id: 'CS', label: 'CS (v1)', version: 1, catalogue_version: 1 },
    ]);
    const offering = (id: string, over: Row = {}) => ({
      ...scope,
      id,
      semester: 1,
      is_active: true,
      courses: { course_code: 'MATH', course_name: 'Algebra' },
      academic_years: { name: '2026/27' },
      ...over,
    });
    prisma.course_offerings.rows.push(
      offering(OFFERING),
      offering(TAKEN),
      offering(person(8), { organization_id: SIBLING }),
      offering(person(9), { is_active: false }),
    );
    prisma.tertiary_offering_publications.rows.push({
      ...scope,
      offering_id: TAKEN,
    });
    expect(await list('offering')).toEqual([
      { id: OFFERING, label: 'MATH Algebra, 2026/27 semester 1' },
    ]);
    const period = (period_key: string, version: number, end: string) => ({
      ...scope,
      id: `${period_key}-${version}`,
      period_key,
      version,
      start_date: new Date('2026-01-01'),
      end_date: new Date(end),
    });
    prisma.tertiary_academic_period_versions.rows.push(
      period('S1', 1, '2098-01-01'),
      period('S1', 2, '2099-01-01'),
      period('OLD', 1, '2026-02-01'),
    );
    expect(await list('period')).toEqual([
      { id: 'S1', label: 'S1: 2026-01-01 to 2099-01-01', version: 2 },
    ]);
    const accepted = (family: string, over: Row) => ({
      ...scope,
      id: `${family}-${String(over.criterion)}-${String(over.state ?? 'ok')}`,
      family,
      programme_id: PROGRAMME,
      rule_course_key: '',
      version: 1,
      state: 'accepted',
      effective_from: new Date(0),
      effective_to: new Date('2099-01-01'),
      ...over,
    });
    prisma.university_qualification_facts.rows.push(
      accepted('delivery_provider', { subject_id: NOMINEE, criterion: 'ACME' }),
      accepted('delivery_provider', {
        subject_id: NOMINEE,
        criterion: 'GONE',
        state: 'revoked',
      }),
      accepted('lecturer_qualification', {
        subject_id: LECTURER,
        criterion: 'PHD',
      }),
      accepted('lecturer_qualification', {
        subject_id: OFFICER,
        criterion: 'MSC',
        effective_to: new Date(1),
      }),
    );
    for (const id of [LECTURER, OFFICER])
      prisma.staff.rows.push({
        ...scope,
        id,
        user_id: id,
        staff_number: 'S1',
        employment_status: 'active',
      });
    prisma.profiles.rows.push({ ...scope, id: LECTURER, full_name: 'Ada' });
    expect(await list('provider')).toEqual([{ id: 'ACME', label: 'ACME' }]);
    expect(await list('lecturer')).toEqual([]);
    expect(await list('lecturer', { programme_key: 'CS' })).toEqual([
      { id: LECTURER, label: 'Ada (S1)' },
    ]);
  });

  it.each([
    ['drafts', DRAFTER, { kind: 'course' }],
    ['catalogue-items', PUBLISHER, {}],
    ['offerings', OFFICER, { kind: 'offering' }],
  ] as const)(
    '%s refuses everybody but its own holder at that school',
    async (path, own, query) => {
      staff(OFFICER, 'TERTIARY_OFFERING_CREATE');
      for (const as of [DRAFTER, PUBLISHER, OFFICER, NOMINEE])
        await get(as, path, query).expect(as === own ? 200 : 403);
      const elsewhere = await get(own, path, {
        ...query,
        organization_id: SIBLING,
      });
      expect([403, 404]).toContain(elsewhere.status);
      w.actingFor.actorSub = 'support';
      await get(own, path, query).expect(403);
    },
  );
});

describe('the same routes refuse', () => {
  const calls = {
    'a course draft': (as: string) => course(as, 'MATH', []),
    'a programme draft': (as: string) => programme(as),
    'a catalogue publication': (as: string) => catalogue(as),
    'an evaluation': (as: string) => evaluate(as, 1),
  };
  const holder = {
    'a course draft': DRAFTER,
    'a programme draft': DRAFTER,
    'a catalogue publication': PUBLISHER,
    'an evaluation': EVALUATOR,
  };
  const names = Object.keys(calls) as Array<keyof typeof calls>;
  const nothing = () => {
    const { prisma } = w;
    expect([
      ...prisma.tertiary_course_versions.rows,
      ...prisma.tertiary_programme_versions.rows,
      ...prisma.tertiary_catalogue_publications.rows,
      ...prisma.tertiary_prerequisite_decisions.rows,
    ]).toHaveLength(0);
  };

  // An evaluation only records what the rules say; it takes no second factor.
  it.each(names.filter((name) => name !== 'an evaluation'))(
    '%s by the holder without a second factor',
    async (name) => {
      const { rows } = w.accessGrants;
      await app.close();
      w = world();
      w.accessGrants.rows.push(...rows);
      app = await qualificationApp(w);
      const refused = await calls[name](holder[name]).expect(403);
      expect(JSON.stringify(refused.body)).toContain(
        'SECURITY.STEP_UP.REQUIRED',
      );
      nothing();
    },
  );
  it.each(names)('%s by staff without the grant', async (name) => {
    await calls[name](NOMINEE).expect(403);
    nothing();
  });
  it.each(names)('%s after the grant was revoked', async (name) => {
    const row = w.accessGrants.rows.find(
      (g) =>
        g.principal_id === holder[name] && (g.operations as unknown[]).length,
    )!;
    w.revocations.rows.push({ ...scope, grant_id: row.id });
    await calls[name](holder[name]).expect(403);
    nothing();
  });
  it.each(names)('%s by a holder at a sibling school', async (name) => {
    for (const row of w.accessGrants.rows)
      if (row.principal_id === holder[name]) row.organization_id = SIBLING;
    w.school = SIBLING;
    const refused = await calls[name](holder[name]);
    expect([403, 404]).toContain(refused.status);
    nothing();
  });
  it.each(names)('%s in a support session', async (name) => {
    w.actingFor.actorSub = 'support';
    await calls[name](holder[name]).expect(403);
    nothing();
  });
  it('the drafter’s own catalogue publication, with both grants', async () => {
    await course(DRAFTER, 'MATH', []).expect(200);
    await course(DRAFTER, 'PHYS', ['MATH']).expect(200);
    await programme(DRAFTER).expect(200);
    w.accessGrants.rows.push(
      grant({
        principal_id: DRAFTER,
        operations: ['tertiary.programme.publish'],
      }),
    );
    await catalogue(DRAFTER).expect(403);
    expect(w.prisma.tertiary_catalogue_publications.rows).toHaveLength(0);
  });
});
