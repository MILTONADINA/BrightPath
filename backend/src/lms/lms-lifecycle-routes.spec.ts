/**
 * AC1/AC2 (BP-BLUEPRINT-0627-001, 0631-001, 0633-001): validated, tenant- and
 * school-predicated lifecycle routes with current and exact-version readers.
 */
import request from 'supertest';
import {
  lifecycleApp,
  OUTSIDERS,
  STUDENT,
  MATERIAL,
  COURSE,
  UNIT,
  SCHOOL,
  SIBLING,
  ADMIN,
  PERSON,
  OTHER,
  TENANT,
} from './lms-lifecycle-routes.spec-helper';

jest.mock('../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn(),
}));

interface Read {
  name: string;
  path: string;
  query: Record<string, string>;
  table:
    | 'lms_governance_versions'
    | 'lms_access_policy_versions'
    | 'lms_guardian_grant_decisions'
    | 'lms_accommodation_decisions'
    | 'lms_discussion_policy_versions'
    | 'lms_completion_evidence'
    | 'lms_media_representations';
}

const completion = { courseId: COURSE, moduleId: UNIT, learnerId: STUDENT };
const media = { materialId: MATERIAL, profileId: 'profile-1' };
/** Every family with a current reader, a version list and an exact version. */
const READS: Read[] = [
  ...[
    'lms_capability_profile',
    'lms_external_resource_registry',
    'lms_transfer_limits',
  ].map((family) => ({
    name: family,
    path: `/lms/governance/${family}`,
    query: {},
    table: 'lms_governance_versions' as const,
  })),
  ...['lms_guardian_material', 'lms_accommodation'].map((family) => ({
    name: `${family} policy`,
    path: `/lms/access/policies/${family}`,
    query: {},
    table: 'lms_access_policy_versions' as const,
  })),
  {
    name: 'accommodation decisions',
    path: `/lms/access/students/${STUDENT}/accommodation-decisions`,
    query: {},
    table: 'lms_accommodation_decisions',
  },
  {
    name: 'discussion policy',
    path: '/lms/evidence/discussion-policies',
    query: {},
    table: 'lms_discussion_policy_versions',
  },
  {
    name: 'completion evidence',
    path: '/lms/evidence/completion',
    query: completion,
    table: 'lms_completion_evidence',
  },
  {
    name: 'media representations',
    path: '/lms/evidence/media-representations',
    query: media,
    table: 'lms_media_representations',
  },
];

let t: Awaited<ReturnType<typeof lifecycleApp>>;
beforeEach(async () => {
  t = await lifecycleApp();
  t.seed();
});
afterEach(async () => {
  await t.app.close();
  jest.restoreAllMocks();
});

const versionsOf = (page: { items: { version: number }[] }) =>
  page.items.map((row) => row.version);

const get = (path: string, query: Record<string, string>) =>
  request(t.app.getHttpServer())
    .get(path)
    .query({ schoolId: SCHOOL, ...query });

describe.each(READS)('$name reads', ({ path, query, table }) => {
  it('route sentinel: serves current, exact and listed versions of its own scope only', async () => {
    const current = await get(`${path}/current`, query).expect(200);
    expect(current.body).toMatchObject({ version: 2 });
    const exact = await get(`${path}/versions/1`, query).expect(200);
    expect(exact.body).toMatchObject({ version: 1 });
    const list = await get(`${path}/versions`, query).expect(200);
    expect(list.body).toMatchObject({
      pagination: 'LIVE_KEYSET',
      nextAfter: null,
    });
    expect(versionsOf(list.body)).toEqual([2, 1]);
    for (const version of [8, 9])
      await get(`${path}/versions/${version}`, query).expect(404);
  });

  it('version sentinel: a published version is returned unchanged after a newer one', async () => {
    const before = await get(`${path}/versions/2`, query).expect(200);
    expect(before.body).toMatchObject({ version: 2 });
    const rows = t.tables[table].rows;
    for (const row of rows.filter((value) => value.version === 2))
      rows.push({
        ...row,
        id: `newer-${String(row.id)}`,
        version: 3,
        version_no: 3,
        evidence_version: 3,
        values: { marker: 'newer' },
        appeal_window_days: 99,
        source: 'newer',
        codec: 'newer',
      });
    const after = await get(`${path}/versions/2`, query).expect(200);
    expect(after.body).toEqual(before.body);
    const current = await get(`${path}/current`, query).expect(200);
    expect(current.body).toMatchObject({ version: 3 });
  });

  it('isolation sentinel: refuses another tenant, a sibling school and impersonation', async () => {
    for (const suffix of ['current', 'versions', 'versions/1']) {
      await get(`${path}/${suffix}`, { ...query, schoolId: SIBLING }).expect(
        404,
      );
      for (const [, user] of OUTSIDERS) {
        t.session.user = user;
        const answer = await get(`${path}/${suffix}`, query);
        expect([403, 404]).toContain(answer.status);
        expect(JSON.stringify(answer.body)).not.toContain('marker');
      }
      t.session.user = { sub: PERSON, tenant_id: TENANT };
    }
  });

  it('pages at most 100 and rejects unknown input', async () => {
    const first = await get(`${path}/versions`, {
      ...query,
      limit: '1',
    }).expect(200);
    expect(versionsOf(first.body)).toEqual([2]);
    expect(first.body.nextAfter).toBe(2);
    const paged = await get(`${path}/versions`, {
      ...query,
      limit: '1',
      after: '2',
    }).expect(200);
    expect(versionsOf(paged.body)).toEqual([1]);
    expect(paged.body.nextAfter).toBeNull();
    await get(`${path}/versions`, { ...query, page: '2' }).expect(400);
    await get(`${path}/versions`, { ...query, after: '0' }).expect(400);
    await get(`${path}/versions`, { ...query, limit: '101' }).expect(400);
    await get(`${path}/versions`, { ...query, tenantId: SCHOOL }).expect(400);
    await get(`${path}/current`, { ...query, schoolId: 'x' }).expect(400);
  });

  it('a version published between two pages is not repeated', async () => {
    const first = await get(`${path}/versions`, {
      ...query,
      limit: '1',
    }).expect(200);
    const rows = t.tables[table].rows;
    for (const row of rows.filter((value) => value.version === 2))
      rows.push({
        ...row,
        id: `between-${String(row.id)}`,
        version: 3,
        version_no: 3,
        evidence_version: 3,
      });
    const second = await get(`${path}/versions`, {
      ...query,
      limit: '1',
      after: String(first.body.nextAfter),
    }).expect(200);
    expect(versionsOf(second.body)).toEqual([1]);
  });

  it('refuses while the operation is not admitted', async () => {
    t.admitted.value = false;
    for (const suffix of ['current', 'versions', 'versions/1']) {
      const answer = await get(`${path}/${suffix}`, query).expect(409);
      expect(answer.body.code).toMatch(/NOT_AVAILABLE/);
    }
  });
});

it('keeps sealed request, reason and evidence columns out of every response', async () => {
  for (const { path, query } of READS) {
    const list = await get(`${path}/versions`, query).expect(200);
    expect(JSON.stringify(list.body)).not.toMatch(
      /sealed-request|private-reason|evidenceState|request|tenant/,
    );
  }
});

it('route sentinel: serves guardian decision history and one exact decision', async () => {
  const path = '/lms/access/guardian-decisions';
  const list = await get(path, {
    materialId: MATERIAL,
    studentId: STUDENT,
    guardianUserId: ADMIN,
    purpose: 'learning',
  }).expect(200);
  expect(versionsOf(list.body)).toEqual([2, 1]);
  const chain = {
    materialId: MATERIAL,
    studentId: STUDENT,
    guardianUserId: ADMIN,
    purpose: 'learning',
  };
  const paged = await get(path, { ...chain, limit: '1', after: '2' }).expect(
    200,
  );
  expect(paged.body.items).toEqual([list.body.items[1]]);
  await get(path, { ...chain, limit: '101' }).expect(400);
  const one = await get(`${path}/${list.body.items[1].id}`, {}).expect(200);
  expect(one.body).toEqual(list.body.items[1]);
  await get(`${path}/${list.body.items[1].id}`, { schoolId: SIBLING }).expect(
    404,
  );
  const foreign = t.tables.lms_guardian_grant_decisions.rows.find(
    (row) => row.version_no === 8,
  );
  await get(`${path}/${String(foreign?.id)}`, {}).expect(404);
});

const uuid = '00000000-0000-4000-8000-000000000001';
const decision = {
  schoolId: SCHOOL,
  intentId: uuid,
  baseVersion: 0,
  requestedBy: ADMIN,
  reason: 'School review',
  evidenceRef: 'evidence-1',
  provenanceRef: 'provenance-1',
  effectiveFrom: '2026-01-01T00:00:00Z',
  effectiveUntil: '2099-01-01T00:00:00Z',
};
const evidence = {
  schoolId: SCHOOL,
  intentId: uuid,
  baseVersion: 2,
  preparedBy: ADMIN,
  reason: 'School review',
  evidenceRef: 'evidence-1',
};
const target = {
  materialId: MATERIAL,
  publicationVersion: 1,
  guardianUserId: ADMIN,
  studentId: STUDENT,
  purpose: 'learning',
  projection: 'summary',
  releaseProfileVersion: 'profile-1',
};
/** [name, path, valid body, the refusal that proves the request reached its lifecycle]. */
const WRITES: [string, string, object, string][] = [
  [
    'governance publish',
    '/lms/governance/lms_transfer_limits/versions',
    {
      schoolId: SCHOOL,
      intentId: uuid,
      baseVersion: 2,
      sourceRef: 'source-9',
      reason: 'School review',
    },
    'PUBLISHED_SOURCE_REQUIRED',
  ],
  [
    'access policy publish',
    '/lms/access/policies',
    {
      ...decision,
      family: 'lms_accommodation',
      values: {
        purposes: [],
        projections: [],
        accommodationRules: ['rule-1'],
      },
      baseVersion: 0,
    },
    'LMS.ACCESS.BASE_VERSION_STALE',
  ],
  [
    'guardian decision',
    '/lms/access/guardian-decisions',
    { ...decision, state: 'approved', target },
    'LMS.ACCESS.BASE_VERSION_STALE',
  ],
  [
    'accommodation decision',
    '/lms/access/accommodation-decisions',
    {
      ...decision,
      state: 'approved',
      target: {
        studentId: STUDENT,
        rule: 'rule-1',
        evidenceState: 'clear',
        evidence: {},
      },
    },
    'LMS.ACCESS.BASE_VERSION_STALE',
  ],
  [
    'access policy draft',
    '/lms/access/policies',
    {
      ...decision,
      stage: 'draft',
      family: 'lms_accommodation',
      values: {
        purposes: [],
        projections: [],
        accommodationRules: ['rule-1'],
      },
      baseVersion: 0,
    },
    'LMS.ACCESS.DRAFTER_MISMATCH',
  ],
  [
    'guardian decision draft',
    '/lms/access/guardian-decisions',
    { ...decision, stage: 'draft', state: 'approved', target },
    'LMS.ACCESS.DRAFTER_MISMATCH',
  ],
  [
    'accommodation decision draft',
    '/lms/access/accommodation-decisions',
    {
      ...decision,
      stage: 'draft',
      state: 'approved',
      target: {
        studentId: STUDENT,
        rule: 'rule-1',
        evidenceState: 'clear',
        evidence: {},
      },
    },
    'LMS.ACCESS.DRAFTER_MISMATCH',
  ],
  [
    'discussion policy publish',
    '/lms/evidence/discussion-policies',
    { ...evidence, appealWindowDays: 1, quarantineHidesDescendants: true },
    'LMS_DISCUSSION_POLICY_PROPOSAL_NOT_AVAILABLE',
  ],
  [
    'completion record',
    '/lms/evidence/completion',
    {
      ...evidence,
      ...completion,
      outcomeRef: 'outcome-1',
      criterionVersion: 'criterion-1',
      sourceVersion: 'source-1',
    },
    'LMS_COMPLETION_CRITERION_NOT_AVAILABLE',
  ],
  [
    'media record',
    '/lms/evidence/media-representations',
    {
      ...evidence,
      ...media,
      artifactHash: 'a'.repeat(64),
      measurementId: uuid,
    },
    'LMS_MEDIA_MATERIAL_NOT_AVAILABLE',
  ],
];

const post = (path: string, body: object) =>
  request(t.app.getHttpServer()).post(path).send(body);

describe.each(WRITES)('%s route', (_name, path, body, reached) => {
  beforeEach(() => {
    Object.assign(t.w.db, {
      course_materials: { findFirst: () => Promise.resolve(null) },
    });
    // A guardian chain id is derived from the target; make its base stale.
    t.tables.lms_guardian_grant_decisions.findFirst.mockImplementation(
      (query?: { where?: Record<string, unknown> }) =>
        Promise.resolve(query?.where?.intent_id ? null : { version_no: 2 }),
    );
  });

  it('write sentinel: reaches its lifecycle with a valid body', async () => {
    const answer = await post(path, body);
    expect(answer.body.code ?? answer.body).toBe(reached);
  });

  it('isolation sentinel: refuses another tenant, a sibling school and impersonation', async () => {
    await post(path, { ...body, schoolId: SIBLING }).expect(404);
    for (const [, user] of OUTSIDERS) {
      t.session.user = user;
      const answer = await post(path, body);
      expect([403, 404]).toContain(answer.status);
    }
  });

  it('rejects unknown and missing fields', async () => {
    await post(path, { ...body, tenantId: SCHOOL }).expect(400);
    await post(path, { schoolId: SCHOOL }).expect(400);
    await post(path, { ...body, reason: '' }).expect(400);
  });
});

it('offers no route that lets a school publish the release-owned capability profile', async () => {
  await post('/lms/governance/lms_capability_profile/versions', {
    schoolId: SCHOOL,
    intentId: uuid,
    baseVersion: 2,
    sourceRef: 'source-9',
    reason: 'School review',
  }).expect(400);
});

it('drafter sentinel: refuses a requestedBy who is not a live person of the tenant', async () => {
  const answer = await post('/lms/access/policies', {
    ...decision,
    requestedBy: uuid,
    family: 'lms_accommodation',
    values: { purposes: [], projections: [], accommodationRules: ['rule-1'] },
  });
  expect(answer.status).toBe(404);
});

it('answers a guardian only about their own grant', async () => {
  // The school comes from the material, so it must exist and none is sent.
  Object.assign(t.w.db, {
    course_materials: {
      findFirst: () => Promise.resolve({ organization_id: SCHOOL }),
    },
  });
  const answer = await request(t.app.getHttpServer())
    .get('/lms/access/guardian-access')
    .query(
      Object.fromEntries(
        Object.entries(target).map(([key, value]) => [key, String(value)]),
      ),
    );
  expect(answer.body.code).toBe('LMS.ACCESS.GUARDIAN_SCOPE_DENIED');
});

it('publishes through two signed-in people: the requester drafts, another decides', async () => {
  const body = {
    ...decision,
    requestedBy: OTHER,
    family: 'lms_accommodation',
    values: { purposes: [], projections: [], accommodationRules: ['rule-1'] },
    baseVersion: 2,
  };
  const before = await post('/lms/access/policies', body);
  expect(before.body.code).toBe('LMS.ACCESS.DRAFT_REQUIRED');
  t.session.user = { sub: OTHER, tenant_id: TENANT };
  await post('/lms/access/policies', { ...body, stage: 'draft' }).expect(201);
  t.session.user = { sub: PERSON, tenant_id: TENANT };
  const published = await post('/lms/access/policies', body);
  expect(published.status).toBe(201);
  expect(published.body.version).toBe(3);
});
