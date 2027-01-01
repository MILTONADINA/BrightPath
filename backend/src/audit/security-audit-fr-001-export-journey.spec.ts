import type { INestApplication } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import {
  grantWorld,
  moduleOver,
  refusals,
  table,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  type GrantWorld,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import {
  AUDIT_CHECKPOINT_MIRROR,
  AUDIT_CHECKPOINT_SIGNER,
} from './audit-checkpoint.port';
import { AuditModule } from './audit.module';
import {
  sealPendingAuditFacts,
  writeAuditCheckpoint,
} from './audit-chain.helper';
import { grantCapability } from '../school-capability-grants/school-capability-grants.lifecycle.helper';

/**
 * Feature 78 FR-001: creating an export over the real route, guards and
 * idempotency interceptor, by a holder of only the stored grant. The database,
 * authentication and the unprovisioned signing custody are replaced; the chain
 * writes are stubbed (they are proven by the lifecycle specs).
 */
jest.mock('./audit-chain.helper', () => ({
  ...jest.requireActual('./audit-chain.helper'),
  sealPendingAuditFacts: jest.fn().mockResolvedValue(0),
  writeAuditCheckpoint: jest.fn().mockResolvedValue({ through_sequence: 0 }),
}));
jest.mock('./security-audit.helper', () => ({
  ...jest.requireActual('./security-audit.helper'),
  captureAuditCohort: jest.fn().mockResolvedValue({
    firstSequence: null,
    upperSequence: 0,
    declaredTotal: 0,
    manifest: { completeness: 'COMPLETE', digest: 'digest-1' },
  }),
}));

const CAPABILITY = 'audit.export';
const ROUTE = '/audit-logs/exports';
const custody: [symbol, unknown][] = [
  [AUDIT_CHECKPOINT_SIGNER, { keyRef: 'spec', sign: () => 's' }],
  [AUDIT_CHECKPOINT_MIRROR, {}],
];

const body = (over: Row = {}): Row => ({
  intent_id: randomUUID(),
  purpose: 'LEGAL_HOLD',
  purpose_reference: 'case-1',
  organization_id: SCHOOL,
  window_start: '2026-01-01T00:00:00Z',
  window_end: '2026-02-01T00:00:00Z',
  recipient: 'the regulator',
  destination: 'a sealed drive',
  irreversible_disclosure_acknowledged: true,
  ...over,
});

/** A unique key, as the real table has. */
function keys() {
  const store = table();
  const create = store.create;
  store.create = (args) =>
    store.rows.some((row) => row.key === args.data.key)
      ? Promise.reject(Object.assign(new Error('unique'), { code: 'P2002' }))
      : create(args);
  const deleteMany = ({ where }: { where: Row }) => {
    const kept = store.rows.filter((row) => row.key !== where.key);
    const count = store.rows.length - kept.length;
    store.rows.splice(0, store.rows.length, ...kept);
    return Promise.resolve({ count });
  };
  return Object.assign(store, { deleteMany });
}

function world() {
  const made = grantWorld();
  const factor = { live: true };
  made.db.idempotency_keys = keys();
  made.db.$queryRaw = () =>
    Promise.resolve(
      factor.live
        ? [
            {
              factor_id: 'f-1',
              elevated_at: new Date(),
              principal_epoch: 0,
              has_verified_factor: true,
            },
          ]
        : [],
    );
  return { ...made, factor };
}

let app: INestApplication | undefined;
afterEach(async () => {
  await app?.close();
  app = undefined;
  jest.clearAllMocks();
});

async function serve(made: GrantWorld, ports = custody, user: Row = {}) {
  class Served {}
  app = await moduleOver(
    made,
    [
      {
        module: Served,
        imports: [AuditModule],
        providers: [
          { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
        ],
      },
    ],
    { sessionId: 'session-1', ...user },
    ports,
  );
  const http = request(app.getHttpServer());
  return (dto: Row, key: string | null = String(dto.intent_id)) => {
    const post = http.post(ROUTE).send(dto);
    return key ? post.set('Idempotency-Key', key) : post;
  };
}

const snapshots = (made: GrantWorld) => made.rows('audit_export_snapshots');

/** Runs `work` while the writing transaction waits for its lock. */
function duringLockWait(made: GrantWorld, work: () => void) {
  made.db.$executeRaw = () => {
    work();
    return Promise.resolve(1);
  };
}

describe('feature 78 FR-001 export creation by the stored grant', () => {
  it('creates the snapshot for the acting school and returns it again', async () => {
    const made = world();
    made.named(CAPABILITY);
    const post = await serve(made);
    const dto = body();
    const first = await post(dto);
    expect(first.status).toBe(201);
    expect(first.body).toMatchObject({ organization_id: SCHOOL });
    const again = await post(dto);
    expect(again.status).toBe(201);
    expect(again.body).toEqual(first.body);
    expect(snapshots(made)).toHaveLength(1);
    expect(snapshots(made)[0]).toMatchObject({
      requested_by: PERSON,
      organization_id: SCHOOL,
      intent_id: dto.intent_id,
    });
  });

  /** FR-086 writes the grant; its HTTP step-up chain is proven on its own. */
  it('from no grant to an export: the school administrator grants it', async () => {
    const made = world();
    const ADMINISTRATOR = randomUUID();
    made.grant({
      principal_id: ADMINISTRATOR,
      role: 'school_administrator',
      operations: [...ROLE_CAPABILITIES.school_administrator],
    });
    made.rows('profiles').push({
      id: ADMINISTRATOR,
      tenant_id: TENANT,
      status: 'active',
      archived_at: null,
    });
    made.rows('session_elevations').push({
      id: randomUUID(),
      tenant_id: TENANT,
      user_id: ADMINISTRATOR,
      session_id: 'admin-session',
      purpose: 'ROLE_GRANT',
      revoked_at: null,
      granted_at: new Date(),
    });
    const secondFactor = made.db.$queryRaw as () => Promise<unknown>;
    // The grant transaction also reads the clock and the duty rules (none).
    made.db.$queryRaw = (query: unknown) => {
      const sql = JSON.stringify(query);
      if (sql.includes('auth_mfa_elevations')) return secondFactor();
      return Promise.resolve(
        sql.includes('transaction_isolation')
          ? [{ epoch_ms: Date.now(), isolation: 'read committed' }]
          : [],
      );
    };
    const post = await serve(made);
    expect((await post(body())).status).toBe(403);

    await grantCapability(
      made.db as never,
      {
        tenantId: TENANT,
        principalId: ADMINISTRATOR,
        impersonated: false,
        mfaVerified: true,
      },
      {
        organizationId: SCHOOL,
        sessionId: 'admin-session',
        capability: CAPABILITY,
        personId: PERSON,
        intentId: randomUUID(),
        effectiveTo: new Date(Date.now() + 86_400_000),
        reason: 'exports audit evidence for the legal hold',
      },
    );

    expect((await post(body())).status).toBe(201);
    expect(snapshots(made)).toHaveLength(1);
  });

  it.each(refusals(CAPABILITY))('refuses %s', async (_name, arrange) => {
    const made = world();
    arrange(made);
    const res = await (await serve(made))(body());
    expect([403, 404]).toContain(res.status);
    expect(snapshots(made)).toEqual([]);
  });

  it('refuses a role label without the grant', async () => {
    const made = world();
    made
      .rows('user_roles')
      .push({ user_id: PERSON, tenant_id: TENANT, role: 'admin' });
    const res = await (await serve(made))(body());
    expect(res.body).toMatchObject({ code: 'AUDIT.EXPORT.NOT_AUTHORIZED' });
    expect(snapshots(made)).toEqual([]);
  });

  it.each([
    ['another school, also held', { organization_id: SIBLING }],
    ['the whole tenant', { organization_id: undefined }],
  ])('keeps to the acting school: refuses %s', async (_name, over) => {
    const made = world();
    made.named(CAPABILITY);
    made.named(CAPABILITY, { organization_id: SIBLING });
    made.rows('profiles')[0].organization_id = SCHOOL;
    const res = await (await serve(made))(body(over));
    expect(res.status).toBe(404);
    expect(snapshots(made)).toEqual([]);
  });

  it('demands the second factor and leaves the key free', async () => {
    const made = world();
    made.named(CAPABILITY);
    made.factor.live = false;
    const post = await serve(made);
    const dto = body();
    const refused = await post(dto);
    expect(refused.body).toMatchObject({ code: 'SECURITY.STEP_UP.REQUIRED' });
    made.factor.live = true;
    expect((await post(dto)).status).toBe(201);
  });

  it.each([
    ['the grant is ended', 403, 'AUDIT.EXPORT.NOT_AUTHORIZED'],
    ['the second factor runs out', 403, 'SECURITY.STEP_UP.REQUIRED'],
  ])(
    'writes no row when %s while it waits for the lock',
    async (name, status, code) => {
      const made = world();
      const grant = made.named(CAPABILITY);
      const post = await serve(made);
      duringLockWait(made, () => {
        if (name === 'the grant is ended') made.revoke(grant);
        else made.factor.live = false;
      });
      const res = await post(body());
      expect(res.status).toBe(status);
      expect(res.body).toMatchObject({ code });
      expect(snapshots(made)).toEqual([]);
      expect(made.rows('idempotency_keys')).toEqual([]);
    },
  );

  it('gives a stored answer only while the grant still holds', async () => {
    const made = world();
    const grant = made.named(CAPABILITY);
    const post = await serve(made);
    const dto = body();
    expect((await post(dto)).status).toBe(201);
    made.revoke(grant);
    const res = await post(dto);
    expect(res.status).toBe(403);
    expect(res.body).not.toHaveProperty('manifest');
  });

  it.each([
    ['with the header', true],
    ['without the header', false],
  ])(
    'refuses the same intent with other content, %s',
    async (_name, header) => {
      const made = world();
      made.named(CAPABILITY);
      const post = await serve(made);
      const dto = body();
      const key = header ? String(dto.intent_id) : null;
      expect((await post(dto, key)).status).toBe(201);
      const res = await post({ ...dto, recipient: 'someone else' }, key);
      expect(res.status).toBe(409);
      expect(snapshots(made)).toHaveLength(1);
    },
  );

  it('refuses another person’s intent', async () => {
    const made = world();
    made.named(CAPABILITY);
    const post = await serve(made);
    const dto = body();
    expect((await post(dto)).status).toBe(201);
    snapshots(made)[0].requested_by = randomUUID();
    const res = await post(dto, randomUUID());
    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ code: 'AUDIT.INTENT.CONFLICT' });
  });

  it('refuses a support session and writes no row', async () => {
    const made = world();
    made.named(CAPABILITY);
    const post = await serve(made, custody, {
      impersonationSessionId: 'i-1',
    });
    const res = await post(body());
    expect(res.status).toBe(403);
    expect(snapshots(made)).toEqual([]);
  });

  it('without a signing key refuses before any write and frees the key', async () => {
    const made = world();
    made.named(CAPABILITY);
    const post = await serve(made, []);
    const dto = body();
    for (const _attempt of [1, 2]) {
      const res = await post(dto);
      expect(res.body).toMatchObject({
        code: 'AUDIT.CHECKPOINT.UNAVAILABLE',
      });
    }
    expect(sealPendingAuditFacts).not.toHaveBeenCalled();
    expect(writeAuditCheckpoint).not.toHaveBeenCalled();
    expect(made.rows('idempotency_keys')).toEqual([]);
    expect(snapshots(made)).toEqual([]);
  });
});
