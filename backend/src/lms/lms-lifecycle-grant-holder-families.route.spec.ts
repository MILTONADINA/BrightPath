/**
 * P5-42 F1: the governance and evidence routes over the real RolesGuard. Only
 * the sign-in is a stub among the guards. NOT shipped wiring: the governance and
 * evidence admission ports refuse everyone there, so `lifecycleApp` answers
 * them, and an evidence write stops at its spied lifecycle method.
 */
import request from 'supertest';
import { approverOperation } from '../approver-grants/approver-families';
import { requestSnapshotPrisma } from '../common/testing/request-snapshot-prisma.spec-helper';
import { LmsCompletionEvidenceLifecycleService } from './evidence/lms-completion-evidence-lifecycle.service';
import { LmsDiscussionPolicyLifecycleService } from './evidence/lms-discussion-policy-lifecycle.service';
import { LmsMediaRepresentationLifecycleService } from './evidence/lms-media-representation-lifecycle.service';
import {
  COURSE,
  lifecycleApp,
  MATERIAL,
  OTHER,
  OUTSIDERS,
  PERSON,
  SCHOOL,
  SIBLING,
  STUDENT,
  TENANT,
  UNIT,
} from './lms-lifecycle-routes.spec-helper';

jest.mock('../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn(),
}));

const uuid = '00000000-0000-4000-8000-000000000001';
const signed = {
  schoolId: SCHOOL,
  intentId: uuid,
  baseVersion: 2,
  preparedBy: OTHER,
  reason: 'School review',
  evidenceRef: 'evidence-1',
};
const completion = { courseId: COURSE, moduleId: UNIT, learnerId: STUDENT };
const media = { materialId: MATERIAL, profileId: 'profile-1' };

const WRITES = [
  {
    path: '/lms/evidence/discussion-policies',
    service: LmsDiscussionPolicyLifecycleService,
    method: 'publish' as const,
    body: { appealWindowDays: 1, quarantineHidesDescendants: true },
  },
  {
    path: '/lms/evidence/completion',
    service: LmsCompletionEvidenceLifecycleService,
    method: 'record' as const,
    body: {
      ...completion,
      outcomeRef: 'outcome-1',
      criterionVersion: 'criterion-1',
      sourceVersion: 'source-1',
    },
  },
  {
    path: '/lms/evidence/media-representations',
    service: LmsMediaRepresentationLifecycleService,
    method: 'record' as const,
    body: { ...media, artifactHash: 'a'.repeat(64), measurementId: uuid },
  },
];
const EVIDENCE_READS = [
  { path: '/lms/evidence/discussion-policies', query: {} },
  { path: '/lms/evidence/completion', query: completion },
  { path: '/lms/evidence/media-representations', query: media },
];

let t: Awaited<ReturnType<typeof lifecycleApp>>;
beforeEach(async () => {
  t = await lifecycleApp({ realRolesGuard: true });
  t.seed();
  // The holder has access_grants rows and no user_roles row.
  const labels = t.w.db.user_roles.rows;
  labels.splice(
    0,
    labels.length,
    ...labels
      .filter((r) => r.user_id !== PERSON)
      .map((r) => ({ ...r, role: 'teacher' })),
  );
  t.w.seed({
    role: 'teacher',
    principal_id: PERSON,
    operations: ['BP-TEACHING-001'],
    effective_to: null,
  });
});
afterEach(async () => {
  await t.app.close();
  jest.restoreAllMocks();
});

const http = () => request(t.app.getHttpServer());
/** What the real RolesGuard reads on a route that names roles. */
function readableByTheRoleGuard() {
  const fake = requestSnapshotPrisma(TENANT, {});
  const reads = [
    'tenants',
    'tenant_security_settings',
    'user_sessions',
    'public_users',
  ];
  for (const model of reads) Object.assign(t.w.db, { [model]: fake[model] });
  const profiles = fake.profiles as { findUnique: () => Promise<unknown> };
  Object.assign(t.w.db.profiles, { findUnique: profiles.findUnique });
}
const without = (family: Parameters<typeof approverOperation>[0]) => {
  const rows = t.w.db.access_grants.rows;
  const own = approverOperation(family);
  rows.splice(
    0,
    rows.length,
    ...rows.filter((r) => !(r.operations as string[]).includes(own)),
  );
};
const noNominations = () => {
  const rows = t.w.db.access_grants.rows;
  rows.splice(0, rows.length, ...rows.filter((r) => r.role !== null));
};
const outsiders = async (
  send: (schoolId: string) => PromiseLike<{ status: number }>,
) => {
  expect((await send(SIBLING)).status).toBe(404);
  for (const [, user] of OUTSIDERS) {
    t.session.user = user;
    expect([403, 404]).toContain((await send(SCHOOL)).status);
  }
  t.session.user = { sub: PERSON, tenant_id: TENANT };
};

describe.each(WRITES)('write $path', ({ path, service, method, body }) => {
  const spy = () =>
    jest
      .spyOn(service.prototype, method)
      .mockResolvedValue({ id: uuid, version: 3, supersedesId: null });
  const send = (schoolId: string) =>
    http()
      .post(path)
      .send({ ...signed, ...body, schoolId });

  it('admits the grant holder to its lifecycle for that school only', async () => {
    const reached = spy();
    await send(SCHOOL).expect(201);
    expect(reached).toHaveBeenCalledTimes(1);
    expect(reached.mock.calls[0][0]).toMatchObject({
      personId: PERSON,
      organizationIds: [SCHOOL],
    });
  });

  it('refuses without a grant, another school, tenant and support', async () => {
    const reached = spy();
    await outsiders(send);
    noNominations();
    await send(SCHOOL).expect(404);
    expect(reached).not.toHaveBeenCalled();
  });
});

describe.each(EVIDENCE_READS)('read $path', ({ path, query }) => {
  const send = (suffix: string) => (schoolId: string) =>
    http()
      .get(`${path}/${suffix}`)
      .query({ ...query, schoolId });

  it('admits the grant holder and refuses everyone else', async () => {
    for (const suffix of ['current', 'versions', 'versions/1']) {
      await send(suffix)(SCHOOL).expect(200);
      await outsiders(send(suffix));
    }
    noNominations();
    await send('current')(SCHOOL).expect(404);
  });
});

it('refuses an evidence read on another family only', async () => {
  without('lms.completion_evidence');
  const answer = await http()
    .get('/lms/evidence/completion/current')
    .query({ ...completion, schoolId: SCHOOL });
  expect(answer.status).toBe(403);
});

describe('governance', () => {
  const path = '/lms/governance/lms_transfer_limits';
  const publish = (schoolId: string) =>
    http().post(`${path}/versions`).send({
      schoolId,
      intentId: uuid,
      baseVersion: 2,
      sourceRef: 'source-9',
      reason: 'School review',
    });

  it('takes the grant holder as far as the published-source check', async () => {
    const answer = await publish(SCHOOL);
    expect(answer.body.code).toBe('PUBLISHED_SOURCE_REQUIRED');
    await outsiders(publish);
    noNominations();
    await publish(SCHOOL).expect(404);
  });

  it.each(['current', 'versions', 'versions/1'])(
    'AC2 %s needs the named grant, not a label',
    async (suffix) => {
      const read = (schoolId = SCHOOL) =>
        http().get(`${path}/${suffix}`).query({ schoolId });
      readableByTheRoleGuard();
      await read().expect(200);
      await outsiders(read);
      without('lms.transfer_limits');
      await read().expect(404);
      t.session.user = { sub: OTHER, tenant_id: TENANT };
      await read().expect(404);
      t.session.user = { sub: PERSON, tenant_id: TENANT, actorSub: OTHER };
      await read().expect(403);
    },
  );

  it('denies self-approval even from another session of the same person', async () => {
    t.source.load.mockResolvedValue({
      tenantId: TENANT,
      schoolId: SCHOOL,
      family: 'lms_transfer_limits',
      profileVersion: 'profile-1',
      artifactRef: 'artifact-1',
      subjectId: PERSON,
      provenance: 'school review',
      effectiveFrom: new Date(0),
      effectiveTo: new Date('2099-01-01'),
    });
    for (const sessionId of ['session-1', 'session-2']) {
      t.session.user = { sub: PERSON, tenant_id: TENANT, sessionId };
      const answer = await publish(SCHOOL).expect(409);
      expect(answer.body.code).toBe('GOVERNANCE_SELF_APPROVAL_DENIED');
    }
    expect(t.tables.lms_governance_versions.create).not.toHaveBeenCalled();
  });
});
