/**
 * Feature 60 FR-025 / FR-027 through HTTP with the real RolesGuard: a holder of
 * a stored school grant drafts a conduct policy and another holder publishes
 * it. Only the database client and the session are doubles.
 */
import { INestApplication, Logger, ValidationPipe } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import request from 'supertest';
import {
  grantWorld,
  moduleOver,
  OTHER_TENANT,
  table,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import { ReleaseAdmissionGuard } from '../../common/guards/release-admission.guard';
import { IdempotencyInterceptor } from '../../common/interceptors/idempotency.interceptor';
import {
  API_REPLAY_RETENTION_ENV,
  API_REPLAY_WINDOW_ENV,
} from '../../common/interceptors/idempotency-window.helper';
import { idempotencyStore } from '../../identity/identity-invitation-pipeline.spec-helper';
import { PrismaService } from '../../prisma/prisma.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import { ConductPolicyDraftController } from './conduct-policy-draft.controller';
import { ConductPolicyDraftService } from './conduct-policy-draft.service';

class PublishModule {}

const CAPABILITY = 'conduct.policy.publish';
const DRAFTS = '/disciplinary/conduct-policy-drafts';
const VERSIONS = '/disciplinary/conduct-policy-versions';
const OTHER_PERSON = '30000000-0000-4000-8000-000000000003';
const INTENT = '50000000-0000-4000-8000-000000000001';
const PUBLISH_INTENT = '50000000-0000-4000-8000-000000000002';
const SESSION = '40000000-0000-4000-8000-000000000001';
const BODY = {
  intent_id: INTENT,
  organization_id: SCHOOL,
  jurisdiction: 'KE',
  effective_from: '2026-01-01T00:00:00.000Z',
};

/** The fake table orders by id; this one also honours `drafted_at desc`. */
function draftTable() {
  const inner = table();
  let tick = 0;
  const newestFirst = () =>
    [...inner.rows].sort((a, b) => Number(b.drafted_at) - Number(a.drafted_at));
  const matching = (where: Record<string, unknown> = {}) =>
    newestFirst().filter((row) =>
      Object.entries(where).every(([key, value]) => row[key] === value),
    );
  return {
    ...inner,
    create: ({ data }: { data: Record<string, unknown> }) =>
      inner.create({
        data: {
          ...data,
          drafted_at: new Date(Date.UTC(2026, 0, 1, 0, ++tick)),
        },
      }),
    findFirst: ({ where }: { where?: Record<string, unknown> }) =>
      Promise.resolve(matching(where)[0] ?? null),
    findMany: ({ where }: { where?: Record<string, unknown> }) =>
      Promise.resolve(matching(where)),
    updateMany: ({
      where,
      data,
    }: {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
    }) => {
      const hit = matching(where);
      hit.forEach((row) =>
        Object.assign(row, data, { version: Number(row.version) + 1 }),
      );
      return Promise.resolve({ count: hit.length });
    },
  };
}

describe('drafting and publishing a conduct policy (FR-025, FR-027)', () => {
  let app: INestApplication;
  let w: ReturnType<typeof grantWorld>;
  const user = { sub: PERSON, sessionId: SESSION } as Record<string, unknown>;

  beforeAll(() => {
    process.env[API_REPLAY_WINDOW_ENV] = String(24 * 60 * 60 * 1000);
    process.env[API_REPLAY_RETENTION_ENV] = String(48 * 60 * 60 * 1000);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => app.close());

  async function start(
    extra: Record<string, unknown> = {},
    elevation: () => boolean = () => true,
  ) {
    w.db.$queryRaw = () => {
      const factor = elevation();
      return Promise.resolve([
        {
          factor_id: factor ? 'f' : null,
          elevated_at: factor ? new Date() : null,
          principal_epoch: factor ? 0 : null,
          has_verified_factor: factor,
        },
      ]);
    };
    w.db.idempotency_keys = idempotencyStore().prisma.idempotency_keys;
    Object.assign(user, extra);
    app = await moduleOver(
      w,
      [
        {
          module: PublishModule,
          controllers: [ConductPolicyDraftController],
          providers: [
            ConductPolicyDraftService,
            { provide: PrismaService, useValue: {} },
            { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
            { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
            {
              provide: APP_PIPE,
              useValue: new ValidationPipe({
                transform: true,
                whitelist: true,
                forbidNonWhitelisted: true,
              }),
            },
          ],
        },
      ],
      user,
    );
  }
  const as = (person: string) => (user.sub = person);
  const post = (path: string, body: object) =>
    request(app.getHttpServer())
      .post(path)
      .set('x-school-id', SCHOOL)
      .send(body);
  const draft = (body: object = BODY) => post(DRAFTS, body);
  const publish = (draftId: string, over: object = {}) =>
    post(VERSIONS, {
      intent_id: PUBLISH_INTENT,
      organization_id: SCHOOL,
      draft_id: draftId,
      expected_version: 1,
      ...over,
    });
  const list = () =>
    request(app.getHttpServer())
      .get(`${DRAFTS}?organization_id=${SCHOOL}`)
      .set('x-school-id', SCHOOL);
  const versions = () => w.rows('conduct_policy_versions');
  const drafts = () => w.rows('conduct_policy_drafts');

  beforeEach(() => {
    w = grantWorld();
    w.db.conduct_policy_drafts = draftTable();
    user.sub = PERSON;
    user.sessionId = SESSION;
    delete user.actorSub;
    for (const id of [PERSON, OTHER_PERSON])
      w.rows('public_users').push({
        id,
        tenant_id: TENANT,
        status: 'active',
        deleted_at: null,
      });
    w.rows('profiles').push({
      id: OTHER_PERSON,
      tenant_id: TENANT,
      status: 'active',
      archived_at: null,
    });
    w.grant({ principal_id: OTHER_PERSON, role: 'teacher' });
  });

  const bothNamed = () => {
    const first = w.named(CAPABILITY);
    const second = w.named(CAPABILITY, { principal_id: OTHER_PERSON });
    return { first, second };
  };
  /** PERSON drafts, then OTHER_PERSON is the caller. */
  const drafted = async (body: object = BODY) => {
    const result = await draft(body);
    expect(result.status).toBe(201);
    as(OTHER_PERSON);
    return result.body.id as string;
  };

  it('writes the version only when a second holder publishes the draft', async () => {
    bothNamed();
    await start();
    const id = await drafted();
    expect(versions()).toEqual([]);
    const result = await publish(id);
    expect(result.status).toBe(201);
    expect(result.body).toMatchObject({ id, jurisdiction: 'KE' });
    expect(versions()).toHaveLength(1);
    expect(versions()[0]).toMatchObject({
      organization_id: SCHOOL,
      created_by: PERSON,
    });
    expect(drafts()[0]).toMatchObject({ published_by: OTHER_PERSON });
  });

  it('refuses the drafter publishing their own draft', async () => {
    bothNamed();
    await start();
    const id = await drafted();
    as(PERSON);
    const result = await publish(id);
    expect(result.status).toBe(403);
    expect(versions()).toEqual([]);
  });

  it('lists the newest draft as publishable to another holder only', async () => {
    bothNamed();
    await start();
    const older = await drafted();
    as(PERSON);
    const newer = await drafted({ ...BODY, intent_id: PUBLISH_INTENT });
    const other = await list();
    expect(other.status).toBe(200);
    expect(
      other.body.data.map((row: { id: string; may_publish: boolean }) => [
        row.id,
        row.may_publish,
      ]),
    ).toEqual([
      [newer, true],
      [older, false],
    ]);
    as(PERSON);
    const own = await list();
    expect(
      own.body.data.some((row: { may_publish: boolean }) => row.may_publish),
    ).toBe(false);
  });

  it('refuses an older draft, a stale version and a second publication', async () => {
    bothNamed();
    await start();
    const older = await drafted();
    as(PERSON);
    const newer = await drafted({ ...BODY, intent_id: PUBLISH_INTENT });
    const superseded = await publish(older, { intent_id: INTENT });
    expect(superseded.status).toBe(409);
    expect(superseded.body.code).toBe('CONDUCT.DRAFT.SUPERSEDED');
    const stale = await publish(newer, { expected_version: 2 });
    expect(stale.status).toBe(409);
    expect((await publish(newer)).status).toBe(201);
    const again = await publish(newer, {
      intent_id: '50000000-0000-4000-8000-000000000009',
      expected_version: 2,
    });
    expect(again.status).toBe(409);
    expect(versions()).toHaveLength(1);
  });

  it.each([
    ['no grant', () => undefined],
    [
      'an administrator label with no named grant',
      () => w.grant({ role: 'school_administrator' }),
    ],
    [
      'a grant at another school only',
      () => w.named(CAPABILITY, { organization_id: SIBLING }),
    ],
    [
      'a grant of another tenant',
      () => w.named(CAPABILITY, { tenant_id: OTHER_TENANT }),
    ],
  ])('refuses %s on draft, publish and list', async (_name, seed) => {
    seed();
    await start();
    for (const result of [await draft(), await publish(INTENT), await list()])
      expect([403, 404]).toContain(result.status);
    expect(drafts()).toEqual([]);
    expect(versions()).toEqual([]);
  });

  it('refuses a support session', async () => {
    bothNamed();
    await start({ actorSub: '30000000-0000-4000-8000-000000000009' });
    expect((await draft()).status).toBe(403);
    expect(drafts()).toEqual([]);
  });

  it('asks a second factor of the grant holder', async () => {
    bothNamed();
    await start({}, () => false);
    const result = await draft();
    expect(result.status).toBe(403);
    expect(result.body.code).toBe('SECURITY.STEP_UP.REQUIRED');
    expect(drafts()).toEqual([]);
  });

  it.each(['draft', 'publish'])(
    'refuses a %s whose grant ended while it waited for the lock',
    async (act) => {
      const { first, second } = bothNamed();
      await start();
      const id = act === 'publish' ? await drafted() : '';
      const lost = act === 'publish' ? second : first;
      w.db.$executeRaw = () => {
        w.revoke(lost);
        return Promise.resolve(1);
      };
      const result = act === 'publish' ? await publish(id) : await draft();
      expect(result.status).toBe(403);
      expect(versions()).toEqual([]);
      expect(drafts()).toHaveLength(act === 'publish' ? 1 : 0);
    },
  );

  it('does not answer a stored publication once the grant is gone', async () => {
    const { second } = bothNamed();
    await start();
    const id = await drafted();
    const send = () => publish(id).set('Idempotency-Key', PUBLISH_INTENT);
    expect((await send()).status).toBe(201);
    w.revoke(second);
    expect((await send()).status).toBe(403);
    expect(versions()).toHaveLength(1);
  });

  it('FR-027 admits, after the step-up, the same intent refused before it, once', async () => {
    bothNamed();
    let elevated = false;
    await start({}, () => elevated);
    const send = () => draft().set('Idempotency-Key', INTENT);
    const stale = await send();
    expect(stale.status).toBe(403);
    expect(stale.body.code).toBe('SECURITY.STEP_UP.REQUIRED');
    elevated = true;
    expect((await send()).status).toBe(201);
    expect((await send()).status).toBe(201);
    expect(drafts()).toHaveLength(1);
  });

  it('FR-027 answers the stored draft and version for a repeated intent', async () => {
    bothNamed();
    await start();
    const first = await draft();
    const again = await draft();
    expect(again.body).toEqual(first.body);
    expect(drafts()).toHaveLength(1);
    as(OTHER_PERSON);
    const published = await publish(first.body.id);
    const repeated = await publish(first.body.id);
    expect(repeated.status).toBe(201);
    expect(repeated.body).toEqual(published.body);
    expect(versions()).toHaveLength(1);
  });

  it('FR-027 refuses the same intent with other content or another person', async () => {
    bothNamed();
    await start();
    await draft();
    const changed = await draft({ ...BODY, jurisdiction: 'UG' });
    expect(changed.status).toBe(409);
    expect(changed.body.code).toBe('DUPLICATE_INTENT_DIFFERENT_BODY');
    as(OTHER_PERSON);
    const theirs = await draft();
    expect(theirs.status).toBe(409);
    expect(theirs.body.code).toBe('DUPLICATE_INTENT_DIFFERENT_BODY');
    expect(drafts()).toHaveLength(1);
  });

  it('FR-027 refuses a request without an intent', async () => {
    bothNamed();
    await start();
    const { intent_id: _omitted, ...body } = BODY;
    expect((await draft(body)).status).toBe(400);
    expect(drafts()).toEqual([]);
  });

  it.each([
    [`POST /api/v1${VERSIONS}`, CAPABILITY, 'BP-CONDUCT-POLICY-PUBLISH-001'],
    [
      `POST /api/v1${DRAFTS}`,
      'conduct.policy_draft.create',
      'BP-CONDUCT-POLICY-DRAFT-CREATE-001',
    ],
    [
      `GET /api/v1${DRAFTS}`,
      'conduct.policy_draft.list',
      'BP-CONDUCT-POLICY-DRAFT-LIST-001',
    ],
  ])('FR-027 catalogues %s under its own pending id', (binding, op, id) => {
    const rows = [...RELEASE_CATALOGUE_ENTRIES].filter(
      (entry) => entry.binding === binding,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      catalogue_operation_id: op,
      requirement_id: id,
    });
  });
});
