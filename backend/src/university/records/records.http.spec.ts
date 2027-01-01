/**
 * J150, J151, J155, J156 over the real routes: from an empty school to the
 * published record the existing reader acts on, by people who hold only a stored
 * grant; and every refusal of each write.
 */
import { Logger, type INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { providerAdmitted } from '../university-offering-publication.helper';
import {
  readAchievementEvidence,
  readLecturerQualifications,
} from '../university-catalogue-reads.helper';
import { decidePrerequisites } from '../university-prerequisite-evaluation.helper';
import type { RecordFamily } from './records.families';
import {
  appOf,
  APPROVER,
  COURSE_VERSION,
  DRAFTER,
  nomination,
  OTHER_TENANT,
  type Row,
  SCHOOL,
  SIBLING,
  STAFF,
  STUDENT,
  TENANT,
  world,
  type World,
} from './records.world.spec-helper';

const ROOT = '/university/records';
const LEAF = { tenant_id: TENANT, organization_id: SCHOOL };
const DOCUMENT = {
  source_document_ref: 'Senate minute 4',
  source_document_date: '2026-11-02',
};

const FIELDS: Record<RecordFamily, Row> = {
  lecturer_qualification: {
    staff_id: STAFF,
    programme_key: 'BSC',
    effective_from: '2026-01-01',
  },
  delivery_provider: {
    provider_code: 'PARTNER-1',
    admitted_from: '2026-01-01',
  },
  achievement_evidence: {
    student_id: STUDENT,
    course_key: 'MTH101',
    passed: true,
  },
  prerequisite_waiver: {
    student_id: STUDENT,
    course_version_id: COURSE_VERSION,
    course_key: 'MTH101',
  },
};

const today = () => new Date();

/** What the product's existing reader says about the written row. */
const READERS: Record<RecordFamily, (w: World) => Promise<unknown>> = {
  lecturer_qualification: async (w) =>
    (await readLecturerQualifications(w.prisma, LEAF, [STAFF], 'BSC', today()))
      .length,
  delivery_provider: (w) =>
    providerAdmitted(w.prisma, LEAF, 'PARTNER-1', today()),
  achievement_evidence: async (w) =>
    (await readAchievementEvidence(w.prisma, LEAF, STUDENT, ['MTH101'])).length,
  prerequisite_waiver: async (w) =>
    (
      await decidePrerequisites(
        w.prisma,
        LEAF,
        STUDENT,
        { prerequisites: ['MTH101'], version: 3 },
        { client: 1, live: 1 },
      )
    )[0].outcome,
};
const ACTED: Record<RecordFamily, [unknown, unknown]> = {
  lecturer_qualification: [0, 1],
  delivery_provider: [false, true],
  achievement_evidence: [0, 1],
  prerequisite_waiver: ['unmet', 'waived'],
};

let w: World;
let app: INestApplication;

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());
beforeEach(async () => {
  w = world();
  app = await appOf(w);
});
afterEach(() => app.close());

const as = (sub: string) => {
  w.who.sub = sub;
};
const post = (path: string, body: object, key: string = randomUUID()) =>
  request(app.getHttpServer())
    .post(`${ROOT}${path}`)
    .set('X-Idempotency-Key', key)
    .send(body);
const get = (path: string) =>
  request(app.getHttpServer()).get(`${ROOT}${path}`);
const name = (family: RecordFamily, ...people: string[]) =>
  people.forEach((p) =>
    w.prisma.access_grants.rows.push(nomination(p, family)),
  );

const draftBody = (family: RecordFamily, over: Row = {}) => ({
  family,
  organization_id: SCHOOL,
  intent_id: randomUUID(),
  ...DOCUMENT,
  ...FIELDS[family],
  ...over,
});
const decision = (family: RecordFamily, draft: Row, over: Row = {}) => ({
  family,
  organization_id: SCHOOL,
  intent_id: randomUUID(),
  draft_digest: draft.draft_digest,
  ...over,
});

async function drafted(family: RecordFamily): Promise<Row> {
  as(DRAFTER);
  const answer = await post('/drafts', draftBody(family));
  expect(answer.status).toBe(201);
  return answer.body.data;
}

describe.each(Object.keys(FIELDS) as RecordFamily[])('%s', (family) => {
  const publicationPath = (draft: Row) => `/drafts/${draft.id}/publications`;

  it('goes from nothing to a record the reader acts on, then withdraws it', async () => {
    name(family, DRAFTER, APPROVER);
    const schools = await get('/schools').expect(200);
    expect(schools.body.data.items).toEqual([
      expect.objectContaining({ id: SCHOOL, families: [family] }),
    ]);
    const [before, after] = ACTED[family];
    expect(await READERS[family](w)).toEqual(before);

    const draft = await drafted(family);
    as(APPROVER);
    const waiting = await get(
      `/drafts?family=${family}&organization_id=${SCHOOL}`,
    ).expect(200);
    expect(waiting.body.data.items).toHaveLength(1);
    await post(publicationPath(draft), decision(family, draft)).expect(201);
    expect(await READERS[family](w)).toEqual(after);

    const list = await get(
      `?family=${family}&organization_id=${SCHOOL}`,
    ).expect(200);
    const record = list.body.data.items[0];
    expect(record.withdrawn).toBe(false);
    await post(`/${record.id}/withdrawals`, {
      family,
      organization_id: SCHOOL,
      intent_id: randomUUID(),
      reason: 'Issued in error',
    }).expect(201);
    expect(await READERS[family](w)).toEqual(before);
  });

  it('refuses the author publishing their own draft, provably with no effect', async () => {
    name(family, DRAFTER);
    const draft = await drafted(family);
    const refused = await post(
      publicationPath(draft),
      decision(family, draft),
    ).expect(403);
    expect(refused.body).toEqual(
      expect.objectContaining({ code: 'OPERATION.NOT_PERMITTED' }),
    );
    expect(await READERS[family](w)).toEqual(ACTED[family][0]);
  });

  /** The draft write and the publication, each with one thing taken away. */
  const refusals: [string, number, (w: World) => void][] = [
    [
      'a role label only',
      403,
      (state) => {
        state.prisma.access_grants.rows.splice(2);
        state.prisma.user_roles.rows.push({
          tenant_id: TENANT,
          user_id: state.who.sub,
          role: 'admin',
          organization_id: SCHOOL,
        });
      },
    ],
    [
      'a nomination at another school only',
      403,
      (state) => {
        state.prisma.access_grants.rows
          .slice(2)
          .forEach((row: Row) => (row.organization_id = SIBLING));
      },
    ],
    ['another tenant', 403, (state) => (state.who.tenant = OTHER_TENANT)],
    ['a support session', 403, (state) => (state.who.support = true)],
    ['no second factor', 403, (state) => (state.elevated = false)],
  ];

  it.each(refusals)('refuses %s at draft', async (_label, status, take) => {
    name(family, DRAFTER);
    take(w);
    await post('/drafts', draftBody(family)).expect(status);
    expect(w.prisma.tvet_rule_drafts.rows).toHaveLength(0);
  });

  it.each(refusals)(
    'refuses %s at publication, ending and withdrawal',
    async (_label, status, take) => {
      name(family, DRAFTER, APPROVER);
      const draft = await drafted(family);
      as(APPROVER);
      take(w);
      await post(publicationPath(draft), decision(family, draft)).expect(
        status,
      );
      await post(
        `/drafts/${draft.id}/endings`,
        decision(family, draft, { outcome: 'rejected', reason: 'No' }),
      ).expect(status);
      await post(`/${randomUUID()}/withdrawals`, {
        family,
        organization_id: SCHOOL,
        intent_id: randomUUID(),
        reason: 'No',
      }).expect(status);
      expect(w.prisma.tvet_rule_draft_endings.rows).toHaveLength(0);
      expect(w.prisma.tertiary_delivery_providers.rows).toHaveLength(0);
    },
  );

  it.each<[string, (state: World) => void]>([
    [
      'the nomination ends',
      (state) => state.prisma.access_grants.rows.splice(2),
    ],
    ['the second factor runs out', (state) => (state.elevated = false)],
  ])(
    'refuses when %s while waiting for the lock, writing nothing and freeing the key',
    async (_label, change) => {
      name(family, DRAFTER);
      const body = draftBody(family);
      const key = randomUUID();
      w.onLock = () => change(w);
      await post('/drafts', body, key).expect(403);
      expect(w.prisma.tvet_rule_drafts.rows).toHaveLength(0);
      expect(w.prisma.idempotency_keys.rows).toHaveLength(0);
    },
  );

  it('answers a repeat with the stored answer only while still named', async () => {
    name(family, DRAFTER);
    const body = draftBody(family);
    const key = randomUUID();
    const first = await post('/drafts', body, key).expect(201);
    const again = await post('/drafts', body, key);
    expect(again.body.data).toEqual(first.body.data);
    expect(w.prisma.tvet_rule_drafts.rows).toHaveLength(1);
    w.prisma.access_grants.rows.splice(2);
    const after = await post('/drafts', body, key).expect(403);
    expect(after.body.data).toBeUndefined();
  });

  it('refuses the same intent from another person or with other content', async () => {
    name(family, DRAFTER, APPROVER);
    const body = draftBody(family);
    await post('/drafts', body).expect(201);
    await post('/drafts', {
      ...body,
      source_document_ref: 'Another document',
    }).expect(409);
    as(APPROVER);
    await post('/drafts', body).expect(409);
    expect(w.prisma.tvet_rule_drafts.rows).toHaveLength(1);
  });

  it('publishes only the newest draft that was read', async () => {
    name(family, DRAFTER, APPROVER);
    const older = await drafted(family);
    const newer = await drafted(family);
    as(APPROVER);
    await post(publicationPath(older), decision(family, older)).expect(409);
    await post(
      publicationPath(newer),
      decision(family, newer, { draft_digest: older.draft_digest }),
    ).expect(409);
  });
});

describe('own case', () => {
  it.each<[RecordFamily, (w: World) => void]>([
    [
      'lecturer_qualification',
      (state) => (state.prisma.staff.rows[0].user_id = DRAFTER),
    ],
    [
      'achievement_evidence',
      (state) => (state.prisma.students.rows[0].profile_id = DRAFTER),
    ],
    [
      'prerequisite_waiver',
      (state) => (state.prisma.students.rows[0].profile_id = DRAFTER),
    ],
  ])('nobody records their own %s', async (family, mine) => {
    name(family, DRAFTER);
    mine(w);
    await post('/drafts', draftBody(family)).expect(403);
  });
});

describe('choices', () => {
  it.each([
    ['staff', 1],
    ['students', 1],
    ['programmes', 1],
    ['courses', 2],
    ['requirements', 1],
  ])('lists %s of the school only', async (kind, count) => {
    name('prerequisite_waiver', DRAFTER);
    const answer = await get(
      `/choices?family=prerequisite_waiver&organization_id=${SCHOOL}&kind=${kind}`,
    ).expect(200);
    expect(answer.body.data.items).toHaveLength(count);
    await get(
      `/choices?family=prerequisite_waiver&organization_id=${SIBLING}&kind=${kind}`,
    ).expect(403);
  });
});
