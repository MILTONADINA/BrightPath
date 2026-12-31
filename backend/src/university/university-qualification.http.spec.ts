/**
 * Feature 88 J150, J151, J155, J156: the qualification routes admit a staff
 * member on a stored approver nomination and refuse without it. Real module,
 * named-approver service and grant sources; only SupabaseGuard is replaced, to
 * say who is signed in and take that request's snapshot. Prisma is an
 * in-memory double. No user_roles row exists.
 */
import { Logger, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { QUALIFICATION_APPROVERS } from './qualifications/qualification-contract';
import {
  ROOT,
  TENANT,
  SCHOOL,
  SIBLING,
  PERSON,
  PROGRAMME,
  SIBLING_PROGRAMME,
  STUDENT,
  grant,
  nomination,
  world,
  qualificationApp,
  type Row,
} from './university-qualification-http.spec-helper';

let app: INestApplication;
let w: ReturnType<typeof world>;
beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());
beforeEach(async () => {
  w = world();
  app = await qualificationApp(w);
});
afterEach(() => app.close());

describe.each(
  Object.keys(QUALIFICATION_APPROVERS) as Array<
    keyof typeof QUALIFICATION_APPROVERS
  >,
)('%s records', (family) => {
  const get = () =>
    request(app.getHttpServer()).get(
      `${ROOT}/${family}/facts?programme_id=${PROGRAMME}`,
    );

  it('admits the named person who has no user_roles row', async () => {
    w.accessGrants.rows.push(nomination(family));
    const response = await get();
    expect(response.status).toBe(200);
    expect(response.body.pagination).toBe('LIVE_KEYSET');
    expect(w.userRoles.rows).toHaveLength(0);
  });

  it.each(['drafts', 'publications', 'facts'])(
    'refuses missing and expired proof before %s',
    async (path) => {
      w.accessGrants.rows.push(nomination(family));
      const proofs = w.prisma.session_reauth_proofs.rows;
      const proof = proofs.pop()!;
      const write = () =>
        request(app.getHttpServer()).post(`${ROOT}/${family}/${path}`).send({});
      await write().expect(403);
      proofs.push({ ...proof, authenticated_at: new Date(0) });
      await write().expect(403);
      expect(w.prisma.session_reauth_proofs.findFirst).toHaveBeenCalledTimes(2);
    },
  );

  it('retries the same draft once, separates publication and records one decision', async () => {
    const { prisma } = w;
    const scope = { tenant_id: TENANT, organization_id: SCHOOL };
    const actor = '30000000-0000-4000-8000-000000000003';
    w.accessGrants.rows.push(
      nomination(family),
      grant({ principal_id: actor, role: 'teacher' }),
      nomination(family, { principal_id: actor }),
    );
    const base = { reason: 'review', evidence: ['record'] };
    const post = (path: string, body: Row) =>
      request(app.getHttpServer())
        .post(`${ROOT}/${family}/${path}`)
        .send({ ...base, ...body });
    const draft = () =>
      post('drafts', {
        intent_id: 'draft-1',
        programme_id: PROGRAMME,
        codes: ['A'],
        effective_from: '2020-01-01T00:00:00Z',
        effective_to: '2099-01-01T00:00:00Z',
      });
    const proofs = prisma.session_reauth_proofs.rows;
    const proof = proofs.pop()!;
    await draft().expect(403);
    expect(prisma.university_qualification_policy_drafts.rows).toHaveLength(0);
    proofs.push(proof);
    const first = await draft().expect(200);
    expect((await draft().expect(200)).body.id).toBe(first.body.id);
    expect(prisma.university_qualification_policy_drafts.rows).toHaveLength(1);
    const publish = () =>
      post('publications', { intent_id: 'publish-1', draft_id: first.body.id });
    await publish().expect(422);
    expect(prisma.university_qualification_policies.rows).toHaveLength(0);
    w.person = actor;
    await publish().expect(403);
    proofs.push({ ...proof, user_id: actor });
    const drafts = prisma.university_qualification_policy_drafts.rows;
    drafts.unshift({ ...drafts[0], id: STUDENT });
    await publish().expect(409);
    drafts.shift();
    expect(prisma.university_qualification_policies.rows).toHaveLength(0);
    await publish().expect(200);
    await publish().expect(200);
    expect(prisma.university_qualification_policies.rows).toHaveLength(1);
    prisma.staff.rows.push({
      ...scope,
      id: STUDENT,
      user_id: STUDENT,
      employment_status: 'active',
    });
    prisma.students.rows.push({
      ...scope,
      id: STUDENT,
      profile_id: STUDENT,
      current_status: 'active',
    });
    prisma.learner_record_versions.rows.push({
      ...scope,
      id: PERSON,
      family: 'student-achievement',
      student_id: STUDENT,
      record_id: PERSON,
      record_version: 2,
      action: 'SET',
      publication: { ...scope, published_at: new Date(0) },
      achievement: { ...scope, title: 'Merit' },
    });
    prisma.tertiary_catalogue_publications.rows.push({
      ...scope,
      manifest: [
        { kind: 'course', id: 'B', reviewed: true },
        { kind: 'programme', id: 'CS', reviewed: true },
      ],
      created_at: new Date(),
    });
    prisma.tertiary_programme_versions.rows.push({
      ...scope,
      id: PERSON,
      programme_key: 'CS',
      version: 1,
      academic_program_id: PROGRAMME,
      components: ['B'],
      created_at: new Date(0),
    });
    prisma.tertiary_course_versions.rows.push({
      ...scope,
      id: PERSON,
      course_key: 'B',
      prerequisites: ['A'],
      version: 7,
      created_at: new Date(0),
    });
    if (family === 'prerequisite_waiver')
      prisma.university_qualification_facts.rows.push({
        ...scope,
        id: PERSON,
        family: 'achievement',
        subject_id: STUDENT,
        programme_id: PROGRAMME,
        criterion: 'A',
        version: 2,
        state: 'accepted',
        effective_from: new Date(0),
        effective_to: new Date('2099-01-01'),
      });
    const record = () =>
      post('facts', {
        intent_id: 'fact-1',
        programme_id: PROGRAMME,
        subject_id: STUDENT,
        criterion: 'A',
        state: 'accepted',
        effective_to: '2098-01-01T00:00:00Z',
        ...(family === 'achievement'
          ? {
              source_kind: 'published_result',
              source_id: PERSON,
              passed: true,
              grade_state: 'published',
            }
          : {}),
        ...(family === 'prerequisite_waiver' ? { evidence_id: PERSON } : {}),
      });
    if (family === 'achievement') {
      const source = prisma.learner_record_versions.rows[0];
      source.organization_id = SIBLING;
      await record().expect(422);
      source.organization_id = SCHOOL;
    }
    if (family === 'prerequisite_waiver') {
      const publication = prisma.tertiary_catalogue_publications.rows[0];
      publication.organization_id = SIBLING;
      await record().expect(422);
      publication.organization_id = SCHOOL;
    }
    proofs.pop();
    await record().expect(403);
    expect(prisma.audit_logs.rows).toHaveLength(2);
    proofs.push({ ...proof, user_id: actor });
    const saved = await record().expect(200);
    expect((await record().expect(200)).body.id).toBe(saved.body.id);
    if (family === 'achievement')
      expect(prisma.university_qualification_facts.rows[0].source_version).toBe(
        2,
      );
    if (family === 'prerequisite_waiver')
      expect(prisma.university_qualification_facts.rows[0].rule_version).toBe(
        7,
      );
    expect(prisma.audit_logs.rows).toHaveLength(3);
    proofs.length = 0;
    await record().expect(403);
    expect(w.userRoles.rows).toHaveLength(0);
  });

  it('refuses a different tenant nomination', async () => {
    w.accessGrants.rows.push(nomination(family, { tenant_id: SIBLING }));
    await get().expect(403);
  });

  it('refuses a role label alone', async () => {
    w.accessGrants.rows.length = 0;
    w.userRoles.rows.push({
      user_id: PERSON,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      role: 'admin',
    });
    await get().expect(403);
  });

  it('refuses support even with a nomination', async () => {
    w.actingFor = { actorSub: SIBLING };
    w.accessGrants.rows.push(nomination(family));
    await get().expect(403);
  });

  it('refuses a staff member with no nomination', async () => {
    await get().expect(403);
  });

  it('refuses after the nomination is revoked', async () => {
    const row = nomination(family);
    w.accessGrants.rows.push(row);
    w.revocations.rows.push({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      grant_id: row.id,
    });
    await get().expect(403);
  });

  it('refuses a nomination held at a sibling school only', async () => {
    w.accessGrants.rows.push(nomination(family, { organization_id: SIBLING }));
    await get().expect(403);
  });
});

it('never labels staff from a sibling profile', async () => {
  w.accessGrants.rows.push(nomination('lecturer_qualification'));
  w.prisma.staff.rows.push({
    tenant_id: TENANT,
    organization_id: SCHOOL,
    employment_status: 'active',
    id: STUDENT,
    user_id: STUDENT,
    staff_number: 'S1',
  });
  w.prisma.profiles.rows.push({
    tenant_id: TENANT,
    organization_id: SIBLING,
    id: STUDENT,
    full_name: 'Sibling',
    status: 'active',
  });
  const res = await request(app.getHttpServer())
    .get(`${ROOT}/lecturer_qualification/subjects`)
    .expect(200);
  expect(res.body.data).toEqual([{ id: STUDENT, label: 'Unnamed (S1)' }]);
});

it.each(['achievement', 'prerequisite_waiver'] as const)(
  'returns minimal %s choices with only that grant',
  async (family) => {
    w.accessGrants.rows.push(nomination(family));
    const scope = { tenant_id: TENANT, organization_id: SCHOOL };
    w.prisma.students.rows.push({
      ...scope,
      id: STUDENT,
      current_status: 'active',
      profile_id: STUDENT,
    });
    w.prisma.learner_record_versions.rows.push({
      ...scope,
      id: PERSON,
      family: 'student-achievement',
      student_id: STUDENT,
      record_id: PERSON,
      record_version: 2,
      action: 'SET',
      publication: { ...scope, published_at: new Date(0) },
      achievement: { ...scope, title: 'Merit' },
    });
    w.prisma.university_qualification_facts.rows.push({
      ...scope,
      id: PERSON,
      family: 'achievement',
      subject_id: STUDENT,
      programme_id: PROGRAMME,
      criterion: 'Merit',
      version: 2,
      state: 'accepted',
      effective_from: new Date(0),
      effective_to: new Date('2099-01-01'),
      reason: 'Private',
    });
    const res = await request(app.getHttpServer())
      .get(
        `${ROOT}/${family}/subjects?subject_id=${STUDENT}&programme_id=${PROGRAMME}`,
      )
      .expect(200);
    expect(res.body.data).toEqual([{ id: PERSON, label: 'Merit (v2)' }]);
  },
);

describe('the programme picker', () => {
  const get = () => request(app.getHttpServer()).get(`${ROOT}/programmes`);

  it('admits a nomination in any one of the four families', async () => {
    w.accessGrants.rows.push(nomination('prerequisite_waiver'));
    const response = await get().expect(200);
    expect(response.body.data).toEqual([
      { id: PROGRAMME, label: 'Computer Science (BSC-CS)' },
    ]);
  });

  it('refuses a person with no nomination', async () => {
    await get().expect(403);
  });
});

/** A programme belongs to the school of its department's faculty. */
describe('a programme of a sibling school', () => {
  const post = (path: string, body: Row) =>
    request(app.getHttpServer()).post(`${ROOT}/${path}`).send(body);
  const base = { intent_id: 'intent-1', reason: 'r', evidence: ['ref'] };
  const PASSED = '2020-01-01T00:00:00Z';

  // A window already closed stops an own-school draft just after the
  // programme check, so the two answers differ only by the programme.
  const draft = (programme_id: string) =>
    post('achievement/drafts', {
      ...base,
      programme_id,
      codes: ['MATH-101'],
      effective_from: PASSED,
      effective_to: PASSED,
    });
  const record = (programme_id: string) =>
    post('lecturer_qualification/facts', {
      ...base,
      programme_id,
      subject_id: STUDENT,
      criterion: 'qualified',
      state: 'accepted',
      effective_to: '2099-01-01T00:00:00Z',
    });

  it('is not listed by the programme picker', async () => {
    w.accessGrants.rows.push(nomination('achievement'));
    const response = await request(app.getHttpServer())
      .get(`${ROOT}/programmes`)
      .expect(200);
    expect(response.body.data).toEqual([
      { id: PROGRAMME, label: 'Computer Science (BSC-CS)' },
    ]);
  });

  it('stays closed to a support session that holds the nomination', async () => {
    w.accessGrants.rows.push(nomination('achievement'));
    w.actingFor = { actorSub: '20000000-0000-4000-8000-000000000002' };
    await request(app.getHttpServer()).get(`${ROOT}/programmes`).expect(403);
    await draft(PROGRAMME).expect(403);
  });

  it('cannot be cited by a policy draft', async () => {
    w.accessGrants.rows.push(nomination('achievement'));
    const own = await draft(PROGRAMME).expect(422);
    expect(own.body.code).toBe('QUALIFICATION_WINDOW_INVALID');
    const sibling = await draft(SIBLING_PROGRAMME).expect(404);
    expect(sibling.body.code).toBe('QUALIFICATION_PROGRAMME_NOT_FOUND');
  });

  it('cannot be cited by a record', async () => {
    w.accessGrants.rows.push(nomination('lecturer_qualification'));
    const own = await record(PROGRAMME).expect(422);
    expect(own.body.code).toBe('QUALIFICATION_SUBJECT_NOT_AVAILABLE');
    const sibling = await record(SIBLING_PROGRAMME).expect(404);
    expect(sibling.body.code).toBe('QUALIFICATION_PROGRAMME_NOT_FOUND');
  });
});

describe('request validation', () => {
  it('refuses a caller-chosen school', async () => {
    await request(app.getHttpServer())
      .get(
        `${ROOT}/achievement/facts?programme_id=${PROGRAMME}&organization_id=${SIBLING}`,
      )
      .expect(400);
  });
});
