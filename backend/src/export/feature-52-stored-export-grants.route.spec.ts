/**
 * Feature 52 (P5-38), feature 30 FR-072/FR-087: the export routes admit a stored
 * named school grant, decided per school and per purpose. The real ExportModule
 * and guard chain run; only the database and the session are replaced.
 */
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  grantWorld,
  moduleOver,
  refusals,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  type GrantWorld,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { ExportModule } from './export.module';
import { currentlyHoldsCapability } from './cohort-export-generation.helper';
import { COHORT_EXPORT_GRANT_TABLE } from './cohort-export-ports';

const ADMIN_REQUEST = 'export.administrative_report.request';
const ADMIN_READ = 'export.administrative_report.read';
const PORTABILITY_READ = 'export.data_subject_portability.read';

const job = (id: string, organization_id: string, purpose: string): Row => ({
  id,
  tenant_id: TENANT,
  organization_id,
  requester_id: PERSON,
  purpose,
  state: 'REQUESTED',
  catalogue_operation_id: `export.${purpose.toLowerCase()}.request`,
  completeness: null,
  format: 'csv',
  locale: 'en-KE',
  row_count: null,
  cohort_row_count: null,
  truncation: null,
  failure_reason: null,
  official_document: false,
  as_of: null,
  expires_at: null,
  artifact_digest: null,
  created_at: new Date('2026-01-01T00:00:00Z'),
  state_changed_at: new Date('2026-01-01T00:00:00Z'),
  export_recipients: [],
});

const J1 = '40000000-0000-4000-8000-000000000001';
const J2 = '40000000-0000-4000-8000-000000000002';
const J3 = '40000000-0000-4000-8000-000000000003';
const J4 = '40000000-0000-4000-8000-000000000004';

/** A session whose second factor is proven, as the assurance read reports it. */
function proveSecondFactor(world: GrantWorld) {
  world.db.$queryRaw = () =>
    Promise.resolve([
      {
        factor_id: 'factor-1',
        elevated_at: new Date(),
        principal_epoch: 0,
        has_verified_factor: true,
      },
    ]);
}

const body = (organization_id = SCHOOL) => ({
  purpose: 'ADMINISTRATIVE_REPORT',
  organization_id,
  filters: {},
  format: 'csv',
  locale: 'en-KE',
  recipient_ids: [PERSON],
  intent_id: '50000000-0000-4000-8000-000000000001',
});

describe('feature 52: export routes over stored named grants', () => {
  let app: INestApplication;
  afterEach(async () => {
    await app?.close();
  });

  async function start(
    world: GrantWorld,
    { factor = true, user = {} }: { factor?: boolean; user?: Row } = {},
  ) {
    if (factor) proveSecondFactor(world);
    app = await moduleOver(world, [ExportModule], {
      sessionId: 'session-1',
      ...user,
    });
    return request(app.getHttpServer());
  }

  it('admits a grant holder, and the purpose still answers disabled', async () => {
    const world = grantWorld();
    world.named(ADMIN_REQUEST);
    const http = await start(world);
    const res = await http.post('/exports').send(body());
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('EXPORT.PURPOSE.DISABLED');
    expect(world.rows('export_jobs')).toHaveLength(0);
  });

  it.each(refusals(ADMIN_REQUEST))(
    'refuses a request with %s',
    async (_n, f) => {
      const world = grantWorld();
      f(world);
      const http = await start(world);
      const res = await http.post('/exports').send(body());
      expect(res.status).toBe(403);
      expect(res.body.code).not.toBe('EXPORT.PURPOSE.DISABLED');
    },
  );

  it('refuses a role-label case: an admin label with no grant', async () => {
    const world = grantWorld({
      user_roles: [
        {
          user_id: PERSON,
          tenant_id: TENANT,
          role: 'admin',
          organization_id: SCHOOL,
        },
      ],
    });
    const http = await start(world);
    const res = await http.post('/exports').send(body());
    expect(res.status).toBe(403);
    expect(res.body.message).toBe('Export capability not granted');
  });

  it('demands step-up from a holder without a proven second factor', async () => {
    const world = grantWorld();
    world.named(ADMIN_REQUEST);
    const http = await start(world, { factor: false });
    const res = await http.post('/exports').send(body());
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('SECURITY.STEP_UP.REQUIRED');
  });

  it('refuses an impersonated session', async () => {
    const world = grantWorld();
    world.named(ADMIN_REQUEST);
    const http = await start(world, {
      user: { actorSub: '30000000-0000-4000-8000-000000000009' },
    });
    const res = await http.post('/exports').send(body());
    expect(res.status).toBe(403);
    expect(res.body.code).not.toBe('EXPORT.PURPOSE.DISABLED');
  });

  it('lists only the school and purpose pairs the caller holds', async () => {
    const world = grantWorld({
      export_jobs: [
        job(J1, SCHOOL, 'ADMINISTRATIVE_REPORT'),
        job(J2, SCHOOL, 'DATA_SUBJECT_PORTABILITY'),
        job(J3, SIBLING, 'ADMINISTRATIVE_REPORT'),
        job(J4, SIBLING, 'DATA_SUBJECT_PORTABILITY'),
      ],
    });
    world.named(ADMIN_READ);
    world.grant({ organization_id: SIBLING, role: 'teacher' });
    world.named(PORTABILITY_READ, { organization_id: SIBLING });
    const http = await start(world);
    const res = await http.get('/exports');
    expect(res.status).toBe(200);
    expect(res.body.items.map((i: { id: string }) => i.id).sort()).toEqual([
      J1,
      J4,
    ]);
    expect((await http.get(`/exports/${J1}`)).status).toBe(200);
    expect((await http.get(`/exports/${J2}`)).status).toBe(404);
    expect((await http.get(`/exports/${J3}`)).status).toBe(404);
  });

  it('does not let a read grant cancel', async () => {
    const world = grantWorld({
      export_jobs: [job(J1, SCHOOL, 'ADMINISTRATIVE_REPORT')],
    });
    world.named(ADMIN_READ);
    const http = await start(world);
    const res = await http
      .post(`/exports/${J1}/cancel`)
      .send({ intent_id: body().intent_id });
    expect(res.status).toBe(403);
    expect(world.rows('export_jobs')[0].state).toBe('REQUESTED');
  });

  it('cannot grant regulator handover or support evidence', async () => {
    for (const purpose of ['regulator_handover', 'support_evidence']) {
      const world = grantWorld();
      world.named(`export.${purpose}.request`);
      const http = await start(world);
      const res = await http
        .post('/exports')
        .send({ ...body(), purpose: purpose.toUpperCase() });
      expect(res.status).toBe(403);
      await app.close();
    }
  });

  it('re-authorizes a background act closed: no session, no second factor', async () => {
    const world = grantWorld();
    world.named(ADMIN_REQUEST);
    await start(world);
    const held = await currentlyHoldsCapability(
      world.db as never,
      app.get(COHORT_EXPORT_GRANT_TABLE),
      TENANT,
      PERSON,
      SCHOOL,
      'ADMINISTRATIVE_REPORT',
      'REQUEST',
    );
    expect(held).toBe(false);
  });
});
