/**
 * BP-BLUEPRINT-0387-001 FR-004: the guardian read takes no school from the
 * caller; the school is the named material's own, derived by the server. Real
 * RolesGuard; only the sign-in is stubbed (release admission stays a double,
 * because the shipped wiring refuses every access operation).
 */
import request from 'supertest';
import {
  ADMIN,
  lifecycleApp,
  MATERIAL,
  OTHER,
  OUTSIDERS,
  PERSON,
  SCHOOL,
  SIBLING,
  STUDENT,
  TENANT,
} from '../lms-lifecycle-routes.spec-helper';
import { memoryTable, type Row } from '../lms-lifecycle.spec-helper';

const COURSE = '60000000-0000-4000-8000-000000000001';
const UNKNOWN = '50000000-0000-4000-8000-000000000099';
const GRANT = '80000000-0000-4000-8000-000000000001';
const query = {
  materialId: MATERIAL,
  publicationVersion: '1',
  guardianUserId: PERSON,
  studentId: STUDENT,
  purpose: 'learning',
  projection: 'summary',
  releaseProfileVersion: 'profile-1',
};

let t: Awaited<ReturnType<typeof lifecycleApp>>;
let materials: ReturnType<typeof memoryTable>;

beforeEach(async () => {
  t = await lifecycleApp({ realRolesGuard: true });
  materials = memoryTable([
    {
      id: MATERIAL,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      publication_state: 'published',
      publication_version_no: 1,
      course_id: COURSE,
      class_id: null,
    },
  ]);
  const target = { ...query, publicationVersion: 1 };
  t.tables.lms_guardian_grant_decisions.rows.push({
    id: 'decision-1',
    tenant_id: TENANT,
    organization_id: SCHOOL,
    chain_id: JSON.stringify([MATERIAL, STUDENT, PERSON, 'learning']),
    version_no: 1,
    state: 'approved',
    record_ref: GRANT,
    effective_from: new Date('2020-01-01T00:00:00Z'),
    effective_until: new Date('2099-01-01T00:00:00Z'),
    request: JSON.stringify({ input: { target } }),
  });
  Object.assign(t.w.db, {
    course_materials: materials,
    lms_capability_profile: memoryTable([
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        capability: 'materials',
        enabled: true,
        guardian_reads_enabled: true,
        release_profile_version: 'profile-1',
      },
    ]),
    student_guardians: { findFirst: jest.fn().mockResolvedValue({ id: 'g' }) },
    student_course_enrollments: {
      findFirst: jest.fn().mockResolvedValue({ id: 'e' }),
    },
    lms_material_guardian_grants: memoryTable([
      {
        id: GRANT,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        revoked_at: null,
      },
    ]),
  });
});
afterEach(async () => {
  await t.app.close();
  jest.restoreAllMocks();
});

const read = (extra: Row = {}) =>
  request(t.app.getHttpServer())
    .get('/lms/access/guardian-access')
    .query({ ...query, ...extra });

it('admits the guardian with no school in the request, at the material school', async () => {
  // A stored grant and no role row: no seeded label admits this caller.
  const labels = t.w.db.user_roles.rows;
  labels.splice(
    0,
    labels.length,
    ...labels.filter((r) => r.user_id !== PERSON),
  );
  // Staff membership as a stored role grant, as hiring writes it.
  t.w.seed({
    role: 'teacher',
    principal_id: PERSON,
    operations: ['BP-TEACHING-001'],
    effective_to: null,
  });
  const answer = await read().expect(200);
  expect(answer.body).toEqual({
    projection: 'summary',
    decisionId: 'decision-1',
  });
  expect(materials.findFirst).toHaveBeenCalledWith(
    expect.objectContaining({
      where: { id: MATERIAL, tenant_id: TENANT },
    }),
  );
});

it('rejects a school named by the caller', async () => {
  await read({ schoolId: SCHOOL }).expect(400);
  await read({ schoolId: SIBLING }).expect(400);
});

it('refuses an unknown material and a school the caller holds nothing at alike', async () => {
  const unknown = await read({ materialId: UNKNOWN }).expect(404);
  materials.rows[0].organization_id = SIBLING;
  const elsewhere = await read().expect(404);
  expect(elsewhere.body.message).toBe(unknown.body.message);
});

it('refuses a caller with neither a grant nor a role at the school', async () => {
  const hers = (row: Row) =>
    row.principal_id === PERSON || row.user_id === PERSON;
  for (const table of [t.w.db.access_grants, t.w.db.user_roles])
    table.rows.splice(
      0,
      table.rows.length,
      ...table.rows.filter((r) => !hers(r)),
    );
  await read().expect(404);
});

it('refuses another tenant and a support session', async () => {
  for (const [, user] of OUTSIDERS) {
    t.session.user = user;
    const answer = await read();
    expect([403, 404]).toContain(answer.status);
  }
  t.session.user = { sub: PERSON, tenant_id: TENANT, actorSub: OTHER };
  await read().expect(403);
});

it('answers a guardian only about their own grant', async () => {
  const answer = await read({ guardianUserId: ADMIN }).expect(409);
  expect(answer.body.code).toBe('LMS.ACCESS.GUARDIAN_SCOPE_DENIED');
});
