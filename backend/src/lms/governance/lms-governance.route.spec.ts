import request from 'supertest';
import { auditFactsTableFake } from '../../audit/integrity/testing/audit-facts.spec-helper';
import { APP_INTERCEPTOR } from '@nestjs/core';
import type { INestApplication } from '@nestjs/common';
import { IdempotencyInterceptor } from '../../common/interceptors/idempotency.interceptor';
import {
  sessionAssurance,
  idempotencyKeyStore,
} from '../../common/testing/idempotency-key-store.spec-helper';
import {
  bootLmsRoutes,
  grantTables,
  namedGrant,
  staffGrant,
  intent,
  TENANT,
  TEACHER,
} from '../lms-named-grant.spec-helper';

const schoolId = intent(1);
const sourceId = intent(2);
const otherSchool = intent(8);
type Row = Record<string, unknown>;
const families = [
  'lms_capability_profile',
  'lms_external_resource_registry',
  'lms_transfer_limits',
];
describe.each(families)('J143 J144 J190 %s', (family) => {
  const path = `/lms/governance/${family}`;
  const capability = `lms.governance.${family}.manage`;
  let app: INestApplication;
  const person = { sub: TEACHER, sessionId: intent(3), actorSub: '' };
  let rows: Row[], grant: Row, source: Row;
  let waiting: () => void;
  let proven: boolean;
  let grants: Row[];
  let database: object;
  const audit = jest.fn();
  const session = sessionAssurance();
  const match = (where: Row, row: Row) =>
    Object.entries(where).every(([k, v]) => v === undefined || v === row[k]);
  beforeEach(async () => {
    person.sub = TEACHER;
    person.actorSub = '';
    proven = true;
    session.stepUp();
    waiting = () => undefined;
    rows = [];
    audit.mockReset();
    grant = namedGrant(capability, { organization_id: schoolId });
    const tables = grantTables(
      [staffGrant({ organization_id: schoolId }), grant],
      [],
      { tenant: TENANT, person: TEACHER, schools: [schoolId, otherSchool] },
    );
    grants = tables.access_grants.rows;
    // The profile names no school: the acting one is the only one granted.
    Object.assign(tables.profiles, {
      findUnique: async () => ({ organization_id: null }),
    });
    source = {
      tenant_id: TENANT,
      organization_id: schoolId,
      id: sourceId,
      version_no: 1,
      operation_id: 'materials.read',
      release_profile_version: 'one',
      enabled: true,
      capability: 'materials',
      outcome_id: 'learning',
      host: 'school.example',
      path_prefix: '/',
      redirect_policy: 'none',
      age_safety_status: 'approved',
      accessibility_status: 'approved',
      link_status: 'available',
      link_checked_at: new Date(),
      tracking_params_allowed: false,
      allow_subdomains: false,
      category: 'document',
      limit_bytes: 100n,
      profile_id: 'one',
      evidence_ref: 'measurement',
      resumable_approved: false,
    };
    const db = {
      ...tables,
      ...auditFactsTableFake(),
      audit_logs: { create: audit },
      $queryRaw: () => (proven ? session.read() : sessionAssurance().read()),
      $executeRaw: async () => {
        waiting();
        return 1;
      },
      $transaction: async (run: (tx: object) => Promise<object>) => run(db),
      idempotency_keys: idempotencyKeyStore(),
      [family]: {
        findMany: ({ where }: { where: Row }) =>
          match(where, source) ? [source] : [],
      },
      lms_governance_versions: {
        findMany: ({ where }: { where: Row }) =>
          rows.filter((row) => match(where, row)),
        findFirst: ({ where }: { where: Row }) =>
          rows.find((row) => match(where, row)) ?? null,
        create: ({ data }: { data: Row }) => {
          const row = {
            ...data,
            id: intent(rows.length + 10),
            created_at: new Date(),
          };
          rows.unshift(row);
          return row;
        },
      },
    };
    database = db;
    app = await bootLmsRoutes(
      db,
      person,
      [],
      [{ provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor }],
    );
    switchHolder = () => {
      person.sub = 'reviewer';
      tables.profiles.rows[0].id = person.sub;
      for (const row of tables.access_grants.rows)
        row.principal_id = person.sub;
    };
  });
  let switchHolder: () => void;
  afterEach(async () => {
    await app?.close();
  });
  const get = (part: string) =>
    request(app.getHttpServer()).get(`${path}/${part}`).query({ schoolId });
  const send = (action = 'draft', baseVersion = 0, n = 4) =>
    request(app.getHttpServer())
      .post(`${path}/versions`)
      .set('Idempotency-Key', intent(n))
      .send({
        schoolId,
        baseVersion,
        action,
        sourceId,
        sourceVersion: 1,
        reason: 'review',
        intentId: intent(n),
      });
  it('AC1 AC2 starts empty, picks evidence, separates author and publisher, withdraws and lists', async () => {
    expect((await get('versions').expect(200)).body.items).toEqual([]);
    expect((await get('sources').expect(200)).body.items[0].id).toBe(sourceId);
    await send().expect(201);
    await send('publish', 1, 5).expect(409);
    switchHolder();
    await send('publish', 1, 6).expect(201);
    await send('publish', 1, 7).expect(409);
    await send('withdraw', 2, 8).expect(201);
    expect(audit).toHaveBeenCalledTimes(3);
    expect((await get('versions')).body.items.map((r: Row) => r.state)).toEqual(
      ['withdrawn', 'published', 'draft'],
    );
  });
  it('AC2 refuses support, sibling, foreign tenant and absent grant', async () => {
    person.actorSub = 'support';
    await get('sources').expect(403);
    person.actorSub = '';
    for (const change of [
      { organization_id: intent(9) },
      { tenant_id: 'foreign' },
      { operations: [] },
    ]) {
      Object.assign(
        grant,
        { organization_id: schoolId, tenant_id: TENANT },
        change,
      );
      await send().expect(403);
    }
    expect(rows).toHaveLength(0);
  });
  it('FR-018 a grant at a second school is not used while another one is the acting school, also for a stored answer', async () => {
    await send().expect(201);
    grants.push(
      staffGrant({ id: intent(20), organization_id: otherSchool }),
      namedGrant(capability, { id: intent(21), organization_id: otherSchool }),
    );
    // Two schools and no acting one: refused.
    await get('sources').expect(403);
    await app.close();
    // The session acts in the other school; the first one is out of reach.
    app = await bootLmsRoutes(
      database,
      person,
      [{ role: 'teacher', organization_id: otherSchool }],
      [{ provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor }],
    );
    await get('sources').expect(403);
    await get('versions').expect(403);
    await send().expect(403);
    await send('draft', 1, 5).expect(403);
    expect(rows).toHaveLength(1);
    await request(app.getHttpServer())
      .get(`${path}/versions`)
      .query({ schoolId: otherSchool })
      .expect(200);
  });
  it('AC-D rechecks after lock, releases refused keys, protects replay', async () => {
    proven = false;
    await send().expect(403);
    proven = true;
    waiting = () => {
      grant.status = 'ENDED';
    };
    await send().expect(403);
    grant.status = 'ACTIVE';
    waiting = () => {
      proven = false;
    };
    await send().expect(403);
    expect(rows).toHaveLength(0);
    waiting = () => undefined;
    proven = true;
    await send().expect(201);
    await send().expect(201);
    expect(rows).toHaveLength(1);
    proven = false;
    await send().expect(403);
    proven = true;
    grant.status = 'ENDED';
    await send().expect(403);
  });
  it('AC-D refuses an evidence change before approval', async () => {
    await send().expect(201);
    switchHolder();
    source.version_no = 2;
    await send('publish', 1, 5).expect(409);
    expect(rows).toHaveLength(1);
  });
  it('AC-D never releases an uncertain outcome after an audit failure', async () => {
    audit.mockRejectedValueOnce(new Error('unknown outcome'));
    await send().expect(500);
    rows = [];
    const retry = await send();
    expect(retry.status).not.toBe(201);
    expect(audit).toHaveBeenCalledTimes(1);
  });
  it('AC2 no scoped source means no policy or write', async () => {
    source.organization_id = intent(9);
    expect((await get('sources').expect(200)).body.items).toEqual([]);
    await send().expect(409);
    expect(rows).toHaveLength(0);
    expect(audit).not.toHaveBeenCalled();
  });
});
