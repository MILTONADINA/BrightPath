import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  COURSE,
  DRAFTER,
  LEARNER,
  MATERIAL,
  MEASUREMENT,
  MODULE,
  PUBLISHER,
  SCHOOL,
  TENANT,
  TEXT,
  namedGrant,
  staffGrant,
  recordsApp,
  world,
  type Row,
  type Session,
} from './lms-records.spec-helper';

jest.mock('../../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn(
    async (
      tx: { audit_logs: { create: (a: object) => unknown } },
      args: object,
    ) => tx.audit_logs.create(args),
  ),
}));

const FAMILIES = [
  {
    job: 'J183',
    path: '/lms/discussion-policies',
    draft: 'lms.discussion.policy.draft',
    publish: 'lms.discussion.policy.publish',
    table: 'lms_discussion_policy_versions',
    content: { appealWindowDays: 7, quarantineHidesDescendants: true },
    other: { appealWindowDays: 9, quarantineHidesDescendants: true },
    written: { appeal_window_days: 7, signed_by: PUBLISHER },
    withdrawn: { appeal_window_days: null, quarantine_hides_descendants: null },
  },
  {
    job: 'J186',
    path: '/lms/completion-records',
    draft: 'lms.completion.evidence.draft',
    publish: 'lms.completion.evidence.record',
    table: 'lms_completion_evidence',
    content: { courseId: COURSE, moduleId: MODULE, learnerId: LEARNER },
    other: null,
    written: { learner_id: LEARNER, revoked_at: null, evidence_version: 1 },
    withdrawn: { revoked_at: expect.any(Date), evidence_version: 2 },
  },
  {
    job: 'J189',
    path: '/lms/media-representations',
    draft: 'lms.media.representation.draft',
    publish: 'lms.media.representation.record',
    table: 'lms_media_representations',
    content: {
      materialId: MATERIAL,
      measurementId: MEASUREMENT,
      codec: 'mp3',
      container: 'mp3',
      alternativeMaterialId: TEXT,
    },
    other: null,
    written: {
      byte_size: 1000n,
      measured_compatible: true,
      licence_download_allowed: false,
      version_no: 1,
    },
    withdrawn: { measured_compatible: false, version_no: 2 },
  },
] as const;

type Family = (typeof FAMILIES)[number];

let app: INestApplication;
let store: ReturnType<typeof world>;
let session: Session;
let liveFactor: boolean;
let thrown: unknown[];

const grants = (family: Family): Row[] => [
  namedGrant(family.draft),
  namedGrant(family.publish, {
    principal_id: PUBLISHER,
    mfa_condition: 'REQUIRED',
  }),
];
const as = (sub: string) => {
  session = { sub, tenant_id: TENANT, sessionId: 'session-1' };
};
const http = () => request(app.getHttpServer());
const draft = (family: Family, extra: object = {}) =>
  http()
    .post(`${family.path}/drafts`)
    .send({
      intentId: randomUUID(),
      action: 'set',
      reason: 'Approved at the staff meeting',
      evidenceRef: 'minutes-12',
      ...family.content,
      ...extra,
    });
const publish = (family: Family, id: string, extra: object = {}) =>
  http()
    .post(`${family.path}/drafts/${id}/publish`)
    .send({ intentId: randomUUID(), baseVersion: 0, ...extra });
const rowsOf = (family: Family) => store[family.table].rows;

async function start(family: Family) {
  store = world(grants(family));
  liveFactor = true;
  Object.assign(store, {
    $queryRaw: async (sql: { strings?: string[] } | string[]) => {
      const text = String(Array.isArray(sql) ? sql : sql.strings);
      if (!text.includes('auth_mfa')) return [{ now: new Date() }];
      return liveFactor
        ? [{ factor_id: 'f', elevated_at: new Date(), principal_epoch: 1 }]
        : [];
    },
  });
  as(DRAFTER);
  thrown = [];
  app = await recordsApp(store, () => session, thrown);
}

describe.each(FAMILIES)('$job two-person record', (family) => {
  beforeEach(() => start(family));
  afterEach(() => app.close());

  it('AC1 drafts, publishes, lists and withdraws from no record at all', async () => {
    expect(rowsOf(family)).toHaveLength(0);
    const made = await draft(family).expect(201);
    expect(rowsOf(family)).toHaveLength(0);
    as(PUBLISHER);
    await publish(family, made.body.id).expect(201);
    expect(rowsOf(family)).toMatchObject([family.written]);
    const page = await http().get(family.path).expect(200);
    expect(page.body.items).toMatchObject([
      { id: made.body.id, version: 1, newest: true, draftedByMe: false },
    ]);

    as(DRAFTER);
    const end = await draft(family, {
      ...Object.fromEntries(
        Object.keys(family.content).map((k) => [k, undefined]),
      ),
      action: 'withdraw',
      targetDraftId: made.body.id,
    }).expect(201);
    as(PUBLISHER);
    await publish(family, end.body.id, { baseVersion: 1 }).expect(201);
    expect(rowsOf(family)[1]).toMatchObject(family.withdrawn);
  });

  it('AC2 refuses without the grant, and a label or staff role is not one', async () => {
    store.access_grants.rows.splice(2);
    await draft(family).expect(403);
    await http().get(family.path).expect(403);
    as(PUBLISHER);
    await publish(family, randomUUID()).expect(403);
    expect(rowsOf(family)).toHaveLength(0);
  });

  it.each(['other school', 'other tenant', 'support session'])(
    'AC2 refuses %s',
    async (kind) => {
      const made = await draft(family).expect(201);
      as(PUBLISHER);
      if (kind === 'other school')
        store.access_grants.rows[3].organization_id = 'school-y';
      if (kind === 'other tenant') session.tenant_id = 'foreign';
      if (kind === 'support session') session.actorSub = LEARNER;
      await publish(family, made.body.id).expect(403);
      await draft(family).expect(403);
      expect(rowsOf(family)).toHaveLength(0);
    },
  );

  it('AC2 refuses the drafter as publisher', async () => {
    store.access_grants.rows.push(
      namedGrant(family.publish, { id: 'both', mfa_condition: 'NONE' }),
    );
    const made = await draft(family).expect(201);
    const refused = await publish(family, made.body.id).expect(409);
    expect(refused.body.code).toBe('LMS_EVIDENCE_SELF_APPROVAL');
    expect(rowsOf(family)).toHaveLength(0);
  });

  it('AC2 asks for the second factor before publishing', async () => {
    const made = await draft(family).expect(201);
    as(PUBLISHER);
    liveFactor = false;
    const refused = await publish(family, made.body.id).expect(403);
    expect(refused.body.code).toBe('SECURITY.STEP_UP.REQUIRED');
    expect(rowsOf(family)).toHaveLength(0);
    liveFactor = true;
    await publish(family, made.body.id).expect(201);
  });

  it.each(['grant', 'factor'])(
    'AC-D1 reads the %s again inside the writing transaction',
    async (what) => {
      const made = await draft(family).expect(201);
      as(PUBLISHER);
      // The authority ends while the request waits for the audit lock.
      Object.assign(store, {
        $executeRaw: async () => {
          if (what === 'grant') store.access_grants.rows.splice(3, 1);
          else liveFactor = false;
          return 1;
        },
      });
      await publish(family, made.body.id).expect(403);
      expect(thrown.at(-1)).toMatchObject({ provenNoEffect: true });
      expect(rowsOf(family)).toHaveLength(0);
    },
  );

  it('AC-D2 answers no replay to a person who lost the grant', async () => {
    const made = await draft(family).expect(201);
    as(PUBLISHER);
    const intentId = randomUUID();
    const first = await publish(family, made.body.id, { intentId }).expect(201);
    const again = await publish(family, made.body.id, { intentId }).expect(201);
    expect(again.body).toEqual(first.body);
    expect(rowsOf(family)).toHaveLength(1);
    store.access_grants.rows.splice(3, 1);
    await publish(family, made.body.id, { intentId }).expect(403);
  });

  it('refuses a stale version and a draft that is no longer the newest', async () => {
    const first = await draft(family).expect(201);
    const second = await draft(family).expect(201);
    as(PUBLISHER);
    const old = await publish(family, first.body.id).expect(409);
    expect(old.body.code).toBe('LMS_RECORD_DRAFT_SUPERSEDED');
    const stale = await publish(family, second.body.id, {
      baseVersion: 1,
    }).expect(409);
    expect(stale.body.code).toBe('LMS_EVIDENCE_VERSION_STALE');
    expect(rowsOf(family)).toHaveLength(0);
  });

  it('AC-D3 says a refusal before the first write wrote nothing', async () => {
    const made = await draft(family).expect(201);
    as(PUBLISHER);
    await publish(family, made.body.id, { baseVersion: 1 }).expect(409);
    liveFactor = false;
    await publish(family, made.body.id).expect(403);
    as(DRAFTER);
    liveFactor = true;
    store.access_grants.rows.push(
      namedGrant(family.publish, { mfa_condition: 'REQUIRED', id: 'own' }),
    );
    await publish(family, made.body.id).expect(409);
    expect(thrown.length).toBeGreaterThanOrEqual(2);
    for (const error of thrown)
      expect(error).toMatchObject({ provenNoEffect: true });
    expect(rowsOf(family)).toHaveLength(0);
  });

  it('keeps one stored intent for one content', async () => {
    const intentId = randomUUID();
    const first = await draft(family, { intentId }).expect(201);
    const again = await draft(family, { intentId }).expect(201);
    expect(again.body).toEqual(first.body);
    const changed = await draft(family, {
      intentId,
      reason: 'Another reason',
    }).expect(409);
    expect(changed.body.code).toBe('LMS_RECORD_INTENT_CONFLICT');
    expect(store.lms_evidence_drafts.rows).toHaveLength(1);
  });
});

describe('J186 and J189 references', () => {
  afterEach(() => app.close());

  it('a learner never drafts or publishes their own completion', async () => {
    const family = FAMILIES[1];
    await start(family);
    store.access_grants.rows.push(
      staffGrant({ id: 'member-3', principal_id: LEARNER }),
      namedGrant(family.publish, { id: 'own', principal_id: LEARNER }),
    );
    const made = await draft(family).expect(201);
    as(LEARNER);
    const refused = await publish(family, made.body.id).expect(409);
    expect(refused.body.code).toBe('LMS_EVIDENCE_SELF_APPROVAL');
    expect(rowsOf(family)).toHaveLength(0);
  });

  it('lists only what the acting school can name', async () => {
    await start(FAMILIES[1]);
    const choices = (query: string) =>
      http().get(`/lms/completion-records/choices?${query}`).expect(200);
    expect((await choices('kind=course')).body.items).toEqual([
      { id: COURSE, label: 'Biology' },
    ]);
    expect(
      (await choices(`kind=learner&courseId=${COURSE}`)).body.items,
    ).toEqual([{ id: LEARNER, label: 'Test Learner' }]);
    store.course_offerings.rows[0].organization_id = 'school-y';
    expect(
      (await choices(`kind=module&courseId=${COURSE}`)).body.items,
    ).toEqual([]);
    expect(SCHOOL).not.toBe('school-y');
  });
});
