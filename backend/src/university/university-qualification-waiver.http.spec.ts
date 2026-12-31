/**
 * Feature 88 J156: a waiver answers one course's published rule in one
 * programme. Real module, guards and request-key interceptor; Prisma is an
 * in-memory double. Everybody holds a stored nomination and no role row.
 */
import { Logger, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  PERSON,
  PROGRAMME,
  ROOT,
  SCHOOL,
  SIBLING,
  STUDENT,
  TENANT,
  nomination,
  qualificationApp,
  world,
  type Row,
} from './university-qualification-http.spec-helper';

const scope = { tenant_id: TENANT, organization_id: SCHOOL };
const OTHER = 'e1000000-0000-4000-8000-00000000000e';
const RULE = {
  B: '20000000-0000-4000-8000-00000000000b',
  C: '20000000-0000-4000-8000-00000000000c',
  D: '20000000-0000-4000-8000-00000000000d',
};
const EVIDENCE = '21000000-0000-4000-8000-000000000001';
const URL = `${ROOT}/prerequisite_waiver`;

let app: INestApplication;
let w: ReturnType<typeof world>;
beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());
afterEach(() => app.close());

/** Courses by programme; every course needs A. */
const publish = (listing: Record<string, Array<keyof typeof RULE>>) => {
  const { prisma } = w;
  prisma.tertiary_catalogue_publications.rows.length = 0;
  prisma.tertiary_programme_versions.rows.length = 0;
  prisma.tertiary_course_versions.rows.length = 0;
  const courses = [...new Set(Object.values(listing).flat())];
  prisma.tertiary_catalogue_publications.rows.push({
    ...scope,
    created_at: new Date(),
    manifest: [
      ...courses.map((id) => ({ kind: 'course', id, reviewed: true })),
      ...Object.keys(listing).map((id) => ({
        kind: 'programme',
        id,
        reviewed: true,
      })),
    ],
  });
  for (const id of courses)
    prisma.tertiary_course_versions.rows.push({
      ...scope,
      id: RULE[id],
      course_key: id,
      version: 1,
      prerequisites: ['A'],
      created_at: new Date(0),
    });
  for (const [id, components] of Object.entries(listing))
    prisma.tertiary_programme_versions.rows.push({
      ...scope,
      id,
      programme_key: id,
      version: 1,
      academic_program_id: id,
      components,
      created_at: new Date(0),
    });
};

beforeEach(async () => {
  w = world();
  app = await qualificationApp(w);
  const { prisma } = w;
  w.accessGrants.rows.push(nomination('prerequisite_waiver'));
  prisma.academic_programs.rows.push({
    ...prisma.academic_programs.rows[0],
    id: OTHER,
  });
  prisma.students.rows.push({
    ...scope,
    id: STUDENT,
    profile_id: STUDENT,
    current_status: 'active',
  });
  for (const programme_id of [PROGRAMME, OTHER])
    prisma.university_qualification_policies.rows.push({
      ...scope,
      id: `policy-${programme_id}`,
      family: 'prerequisite_waiver',
      programme_id,
      version: 1,
      codes: ['A'],
      effective_from: new Date(0),
      effective_to: new Date('2099-01-01'),
    });
  prisma.university_qualification_facts.rows.push({
    ...scope,
    id: EVIDENCE,
    family: 'achievement',
    subject_id: STUDENT,
    programme_id: PROGRAMME,
    criterion: 'Z',
    rule_course_key: '',
    version: 1,
    state: 'accepted',
    effective_from: new Date(0),
    effective_to: new Date('2099-01-01'),
  });
});

/** Only the nomination ends; the person stays staff of the school. */
const endNomination = () => {
  const { rows } = w.accessGrants;
  rows.splice(rows.findIndex((row) => (row.operations as unknown[]).length));
};
const waivers = () =>
  w.prisma.university_qualification_facts.rows.filter(
    (row) => row.family === 'prerequisite_waiver',
  );
const post = (over: Row = {}, key?: string) => {
  const call = request(app.getHttpServer()).post(`${URL}/facts`);
  if (key) void call.set('Idempotency-Key', key);
  return call.send({
    intent_id: 'waiver-1',
    reason: 'review',
    evidence: ['record'],
    programme_id: PROGRAMME,
    subject_id: STUDENT,
    criterion: 'A',
    state: 'accepted',
    effective_to: '2098-01-01T00:00:00Z',
    evidence_id: EVIDENCE,
    ...over,
  });
};

describe('the rule a waiver answers', () => {
  it.each([
    ['no course of the programme has it', { [OTHER]: ['B'] }, {}],
    ['two courses of the programme have it', { [PROGRAMME]: ['B', 'C'] }, {}],
    [
      'the named rule is another programme’s',
      { [PROGRAMME]: ['B'], [OTHER]: ['C'] },
      { rule_id: RULE.C },
    ],
    [
      'the named version is not published',
      { [PROGRAMME]: ['B'] },
      { rule_version: 2 },
    ],
  ] as Array<[string, Record<string, Array<keyof typeof RULE>>, Row]>)(
    'refuses with nothing written when %s',
    async (_name, listing, over) => {
      publish(listing);
      const refused = await post(over).expect(422);
      expect(refused.body.code ?? refused.body.error?.code).toBe(
        'QUALIFICATION_RULE_NOT_PUBLISHED',
      );
      expect(waivers()).toHaveLength(0);
    },
  );

  it('takes the programme’s own rule when another programme has the same prerequisite', async () => {
    publish({ [PROGRAMME]: ['B'], [OTHER]: ['C'] });
    await post().expect(200);
    expect(waivers()).toEqual([
      expect.objectContaining({ rule_course_key: 'B', rule_version: 1 }),
    ]);
  });

  it('keeps one history per course, and withdraws only the record named', async () => {
    publish({ [PROGRAMME]: ['B', 'C'] });
    const b = await post({ intent_id: 'b', rule_id: RULE.B }).expect(200);
    const c = await post({ intent_id: 'c', rule_id: RULE.C }).expect(200);
    expect([b.body, c.body]).toMatchObject([
      { rule_course_key: 'B', version: 1 },
      { rule_course_key: 'C', version: 1 },
    ]);
    // The catalogue moved on: a withdrawal still ends the record it names.
    publish({ [PROGRAMME]: ['D'] });
    const ended = await post({
      intent_id: 'b-end',
      state: 'revoked',
      supersedes_id: b.body.id,
      evidence_id: undefined,
    }).expect(200);
    expect(ended.body).toMatchObject({
      rule_course_key: 'B',
      version: 2,
      state: 'revoked',
    });
    expect(waivers()).toHaveLength(3);
  });

  it('lists only the programme’s rules, for the nominee only', async () => {
    publish({ [PROGRAMME]: ['B', 'C'], [OTHER]: ['D'] });
    const list = () =>
      request(app.getHttpServer()).get(
        `${URL}/subjects?programme_id=${PROGRAMME}`,
      );
    expect((await list().expect(200)).body.data).toEqual([
      { id: RULE.B, label: 'B (v1)', course_key: 'B', prerequisites: ['A'] },
      { id: RULE.C, label: 'C (v1)', course_key: 'C', prerequisites: ['A'] },
    ]);
    endNomination();
    await list().expect(403);
  });
});

describe('a request sent again with its key', () => {
  const again = () => post({}, 'key-1');
  beforeEach(() => publish({ [PROGRAMME]: ['B'] }));

  it('answers the stored decision once and stores no shared answer', async () => {
    const first = await again().expect(200);
    expect((await again().expect(200)).body).toEqual(first.body);
    expect(waivers()).toHaveLength(1);
    expect(w.prisma.idempotency_keys.rows).toHaveLength(0);
  });

  it('refuses once the nomination has ended', async () => {
    await again().expect(200);
    endNomination();
    const refused = await again().expect(403);
    expect(JSON.stringify(refused.body)).not.toContain(waivers()[0].id);
  });

  it('refuses after the person moved to a sibling school, nominated there or not', async () => {
    await again().expect(200);
    w.school = SIBLING;
    await again().expect(403);
    w.accessGrants.rows.push(
      nomination('prerequisite_waiver', { organization_id: SIBLING }),
    );
    const refused = await again();
    expect(refused.status).toBeGreaterThanOrEqual(400);
    expect(JSON.stringify(refused.body)).not.toContain(waivers()[0].id);
  });

  it('succeeds once a refused cause is gone', async () => {
    publish({ [PROGRAMME]: ['B', 'C'] });
    await again().expect(422);
    publish({ [PROGRAMME]: ['B'] });
    await again().expect(200);
    expect(waivers()).toHaveLength(1);
    expect(waivers()[0].actor_id).toBe(PERSON);
  });
});
