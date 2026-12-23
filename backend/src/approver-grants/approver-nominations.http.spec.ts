import { randomUUID } from 'node:crypto';
import {
  ForbiddenException,
  Logger,
  ValidationPipe,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { ReleaseOperationGuard } from '../common/guards/release-operation.guard';
import { projectResponse } from '../common/validation/response-projection';
import { ApproverNominationPageDto } from './dto/approver-nominations.dto';
import { PrismaService } from '../prisma/prisma.service';
import { ApproverGrantsHttpModule } from './approver-grants-http.module';
import { APPROVER_FAMILIES } from './approver-families';
import {
  ADMIN,
  END,
  FAMILY,
  FOREIGN,
  NOW,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from './approver-grants.spec-helper';

/** A test request marks itself as a validated browser session by a header; the
 * real intake binds that mark to the request object.
 */
jest.mock('../auth/bff-request-intake.guard', () => ({
  ...jest.requireActual<object>('../auth/bff-request-intake.guard'),
  hasValidatedBffPrincipal: (req: { headers?: Record<string, string> }) =>
    req.headers?.['x-test-channel'] === 'bff',
}));
/** Stands in for the elevation store; the route-to-purpose map is the wiring
 * owner's, so the real check denies this unmapped controller.
 */
jest.mock('../auth/web-credentials/purpose-elevation.helper', () => ({
  ...jest.requireActual<object>(
    '../auth/web-credentials/purpose-elevation.helper',
  ),
  requirePurposeElevation: (
    _runtime: unknown,
    req: { headers: Record<string, string> },
  ) =>
    req.headers['x-test-elevated'] === 'yes'
      ? Promise.resolve()
      : Promise.reject(new ForbiddenException({ code: 'ELEVATION_NEEDED' })),
}));

type Caller = {
  sub?: string;
  tenant_id?: string;
  sessionId?: string;
  actorSub?: string;
  impersonationSessionId?: string;
};
const SESSION = 'session-fresh';
const BASE = `/access/schools/${SCHOOL}/approvers`;

let app: INestApplication;
let w: ReturnType<typeof world>;
let caller: Caller;

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());

beforeEach(async () => {
  w = world();
  caller = { sub: ADMIN, tenant_id: TENANT, sessionId: SESSION };
  Object.assign(w.db, {
    session_reauth_proofs: {
      findFirst: jest.fn(({ where }: { where: { session_id: string } }) =>
        Promise.resolve(
          where.session_id === SESSION
            ? { authenticated_at: new Date(), method: 'password' }
            : null,
        ),
      ),
    },
  });
  const moduleRef = await Test.createTestingModule({
    imports: [ApproverGrantsHttpModule],
  })
    .overrideProvider(PrismaService)
    .useValue(w.prisma)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: Caller }>().user = caller;
        return true;
      },
    })
    .compile();
  app = moduleRef.createNestApplication({ logger: false });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
});
afterEach(() => app.close());

const body = (over: Record<string, unknown> = {}) => ({
  intent_id: randomUUID(),
  family: FAMILY,
  person_id: PERSON,
  effective_from: NOW.toISOString(),
  effective_to: END.toISOString(),
  reason: 'Appointed by the school board',
  ...over,
});
const name = (over: Record<string, unknown> = {}, key: string = randomUUID()) =>
  request(app.getHttpServer())
    .post(BASE)
    .set('Idempotency-Key', key)
    .send(body(over));
const withdraw = (id: string, over: Record<string, unknown> = {}) =>
  request(app.getHttpServer())
    .post(`${BASE}/${id}/withdrawals`)
    .set('Idempotency-Key', randomUUID())
    .send({
      intent_id: randomUUID(),
      family: FAMILY,
      reason: 'Left the board',
      ...over,
    });
const list = (query = '') =>
  request(app.getHttpServer()).get(`${BASE}${query}`);
const named = () => w.db.access_grants.rows.filter((row) => row.role === null);

describe('what the approvers screen reads (FR-073)', () => {
  it('FR-073 (BP-GRANT-ISSUE-001, BP-GRANT-REVOKE-001): the list carries the closed family list and each named person by name, from this tenant only', async () => {
    const profile = w.db.profiles.rows.find((row) => row.id === PERSON);
    if (!profile) throw new Error('the world has no PERSON profile');
    profile.full_name = 'Amina Nominee';
    // First in the table, so a read without the tenant predicate meets it first.
    w.db.profiles.rows.unshift({
      id: PERSON,
      tenant_id: FOREIGN,
      full_name: 'Another Tenant Name',
      status: 'active',
    });
    const made = await name().expect(201);
    expect(made.body.person_name).toBe('Amina Nominee');
    const page = await list().expect(200);
    expect(page.body.families).toEqual([...APPROVER_FAMILIES]);
    expect(page.body.items).toEqual([
      expect.objectContaining({
        person_id: PERSON,
        person_name: 'Amina Nominee',
      }),
    ]);
    const empty = await list('?family=security.round_assignments').expect(200);
    expect(empty.body.families).toEqual([...APPROVER_FAMILIES]);
  });
});

describe('naming and withdrawing an approver over HTTP (FR-030)', () => {
  it('names a colleague once, withdraws once, and answers only declared fields', async () => {
    const sent = body();
    const first = await name(sent).expect(201);
    expect(first.body).toEqual({
      id: named()[0].id,
      family: FAMILY,
      person_id: PERSON,
      person_name: null,
      named_by: ADMIN,
      effective_from: NOW.toISOString(),
      effective_to: END.toISOString(),
      state: 'ACTIVE',
      withdrawn_at: null,
      withdrawal_reason: null,
      supersedes_id: null,
    });
    const again = await name(sent).expect(201);
    expect(again.body.id).toBe(first.body.id);
    expect(named()).toHaveLength(1);
    const ended = await withdraw(first.body.id).expect(201);
    expect(ended.body).toMatchObject({
      id: first.body.id,
      state: 'WITHDRAWN',
      withdrawn_at: NOW.toISOString(),
      withdrawal_reason: 'Left the board',
    });
    expect(w.db.access_grant_revocations.rows).toHaveLength(1);
    expect(w.updateMany).not.toHaveBeenCalled();
  });

  it.each([
    ['naming yourself', { person_id: ADMIN }, {}, 403, 'APPROVER_SELF_NAMING'],
    [
      'a person who is not an administrator of this school',
      {},
      { sub: OTHER },
      403,
      'APPROVER_ISSUER_REQUIRED',
    ],
    [
      'an impersonated session',
      {},
      { actorSub: OTHER },
      403,
      'APPROVER_ISSUER_REQUIRED',
    ],
    [
      'a support impersonation session',
      {},
      { impersonationSessionId: 'support-1' },
      403,
      'APPROVER_ISSUER_REQUIRED',
    ],
  ])('refuses %s', async (_label, over, as, status, code) => {
    caller = { ...caller, ...as };
    const res = await name(over).expect(status);
    expect(res.body.code).toBe(code);
    expect(named()).toHaveLength(0);
  });

  it.each([
    ['tenant', { tenant_id: undefined }],
    ['subject', { sub: undefined }],
  ])(
    'refuses a caller with no %s, at the step-up guard',
    async (_label, as) => {
      caller = { ...caller, ...as };
      await name().expect(401);
      expect(named()).toHaveLength(0);
    },
  );

  it('refuses a write without a fresh step-up', async () => {
    caller.sessionId = 'session-old';
    const refused = await name().expect(403);
    // The step-up guard's own denial, which names the recovery.
    expect(refused.body.code).toBe('AUTH.REAUTH.REQUIRED');
    expect(named()).toHaveLength(0);
    caller.sessionId = SESSION;
    const made = await name().expect(201);
    caller.sessionId = 'session-old';
    const kept = await withdraw(made.body.id).expect(403);
    expect(kept.body.code).toBe('AUTH.REAUTH.REQUIRED');
    expect(w.db.access_grant_revocations.rows).toHaveLength(0);
  });

  it('serves a browser session that stepped up by purpose elevation, and no other', async () => {
    // No session reauth proof: the elevation alone must carry the step-up.
    caller.sessionId = 'session-old';
    const browser = (elevated: string) =>
      name().set('x-test-channel', 'bff').set('x-test-elevated', elevated);
    const refused = await browser('no').expect(403);
    expect(refused.body.code).toBe('ELEVATION_NEEDED');
    expect(named()).toHaveLength(0);
    await browser('yes').expect(201);
    expect(named()).toHaveLength(1);
  });

  it('refuses a write without an Idempotency-Key or a UUID intent', async () => {
    const missingKey = await request(app.getHttpServer())
      .post(BASE)
      .send(body())
      .expect(400);
    expect(missingKey.body.code).toBe('IDEMPOTENCY_KEY_REQUIRED');
    const badIntent = await name({ intent_id: 'once' }).expect(400);
    expect(badIntent.body.code).toBe('IDEMPOTENCY.INTENT.REQUIRED');
    const made = await name().expect(201);
    await request(app.getHttpServer())
      .post(`${BASE}/${made.body.id}/withdrawals`)
      .send({ intent_id: randomUUID(), family: FAMILY, reason: 'Left' })
      .expect(400);
    expect(named()).toHaveLength(1);
    expect(w.db.access_grant_revocations.rows).toHaveLength(0);
  });

  it.each([
    ['an unlisted family', { family: 'academic_programme' }],
    ['a person id that is not a UUID', { person_id: 'the head' }],
    [
      'a start without a time zone',
      { effective_from: NOW.toISOString().slice(0, 19) },
    ],
    ['an end that is not a date', { effective_to: 'next year' }],
    ['a reason over 500 characters', { reason: 'r'.repeat(501) }],
    ['a predecessor that is not a UUID', { supersedes_id: 'previous' }],
    ['a school chosen in the body', { organization_id: SIBLING }],
    ['a tenant chosen in the body', { tenant_id: FOREIGN }],
  ])('refuses %s before any write', async (_label, over) => {
    await name(over).expect(400);
    expect(w.db.$transaction).not.toHaveBeenCalled();
  });

  it('refuses a school or a nomination id in the path that is not a UUID', async () => {
    await request(app.getHttpServer())
      .post('/access/schools/mine/approvers')
      .set('Idempotency-Key', randomUUID())
      .send(body())
      .expect(400);
    await withdraw('mine').expect(400);
    await request(app.getHttpServer())
      .get('/access/schools/mine/approvers')
      .expect(400);
    expect(w.db.$transaction).not.toHaveBeenCalled();
  });

  it('refuses the administrator of one school in another school', async () => {
    const res = await request(app.getHttpServer())
      .post(`/access/schools/${SIBLING}/approvers`)
      .set('Idempotency-Key', randomUUID())
      .send(body())
      .expect(403);
    expect(res.body.code).toBe('APPROVER_ISSUER_REQUIRED');
    expect(named()).toHaveLength(0);
  });
});

describe('ids in capitals over HTTP (FR-034)', () => {
  const LETTERS = 'abcdefab-cdef-4abc-8def-abcdefabcdef';
  const url = `/access/schools/${SCHOOL.toUpperCase()}/approvers`;
  const rename = () => {
    for (const row of w.db.profiles.rows)
      if (row.id === PERSON) row.id = LETTERS;
    for (const row of w.db.user_roles.rows)
      if (row.user_id === PERSON) row.user_id = LETTERS;
  };
  const post = (path: string, sent: object) =>
    request(app.getHttpServer())
      .post(path)
      .set('Idempotency-Key', randomUUID())
      .send(sent);

  it('names once, withdraws, and lists under either spelling', async () => {
    rename();
    const first = await post(BASE, body({ person_id: LETTERS })).expect(201);
    const second = await post(
      url,
      body({ person_id: LETTERS.toUpperCase() }),
    ).expect(409);
    expect(second.body.code).toBe('APPROVER_ALREADY_NAMED');
    await post(`${url}/${String(first.body.id).toUpperCase()}/withdrawals`, {
      intent_id: randomUUID(),
      family: FAMILY,
      reason: 'Ended',
    }).expect(201);
    const listed = await request(app.getHttpServer()).get(url).expect(200);
    expect(listed.body.items).toEqual([
      expect.objectContaining({ id: first.body.id, state: 'WITHDRAWN' }),
    ]);
  });
});

describe('a nomination with no start (FR-031)', () => {
  it('starts at the database time and a retry returns the same one', async () => {
    const sent = body({ effective_from: undefined });
    w.clock.now = new Date(NOW.getTime() + 60_000);
    const first = await name(sent).expect(201);
    expect(first.body.effective_from).toBe(w.clock.now.toISOString());
    w.clock.now = new Date(NOW.getTime() + 120_000);
    const again = await name(sent).expect(201);
    expect(again.body.id).toBe(first.body.id);
    expect(named()).toHaveLength(1);
  });

  it('still refuses an end that is not after now', async () => {
    const res = await name({
      effective_from: undefined,
      effective_to: NOW.toISOString(),
    }).expect(409);
    expect(res.body.code).toBe('APPROVER_WINDOW_INVALID');
    expect(named()).toHaveLength(0);
  });
});

describe("the school's list of nominations (FR-032)", () => {
  const seedRows = () => {
    const at = (suffix: string) =>
      `50000000-0000-4000-8000-0000000000${suffix}`;
    w.nominated({ id: at('01') });
    w.nominated({ id: at('02'), principal_id: OTHER, effective_from: END });
    w.nominated({ id: at('03'), effective_to: NOW });
    w.nominated({ id: at('04') });
    w.db.access_grant_revocations.rows.push({
      id: randomUUID(),
      tenant_id: TENANT,
      organization_id: SCHOOL,
      grant_id: at('04'),
      revoked_at: NOW,
      reason: 'Left the board',
    });
    w.nominated({ id: at('05'), organization_id: SIBLING });
    w.nominated({ id: at('06'), tenant_id: FOREIGN });
    // Withdrawal facts of another tenant or school must not end a row here.
    for (const [tenant_id, organization_id] of [
      [FOREIGN, SCHOOL],
      [TENANT, SIBLING],
    ])
      w.db.access_grant_revocations.rows.push({
        id: randomUUID(),
        tenant_id,
        organization_id,
        grant_id: at('01'),
        revoked_at: NOW,
        reason: 'Elsewhere',
      });
    // Not a nomination: a capability grant of the same school.
    w.seed({ id: at('07'), role: null, operations: ['access.grant.read'] });
    return at;
  };

  it('returns only this school, each row with its state, without a step-up', async () => {
    const at = seedRows();
    caller.sessionId = 'session-old';
    const res = await list().expect(200);
    expect(
      res.body.items.map((item: { id: string; state: string }) => [
        item.id,
        item.state,
      ]),
    ).toEqual([
      [at('01'), 'ACTIVE'],
      [at('02'), 'SCHEDULED'],
      [at('03'), 'ENDED'],
      [at('04'), 'WITHDRAWN'],
    ]);
    expect(res.body.next_cursor).toBeNull();
  });

  it('pages by key, 25 by default and never more than 100', async () => {
    for (let index = 0; index < 120; index++)
      w.nominated({
        id: `50000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
      });
    const first = await list().expect(200);
    expect(first.body.items).toHaveLength(25);
    expect(first.body.next_cursor).toBe(first.body.items[24].id);
    const next = await list(
      `?limit=100&cursor=${first.body.next_cursor}`,
    ).expect(200);
    expect(next.body.items).toHaveLength(95);
    expect(next.body.next_cursor).toBeNull();
    await list('?limit=101').expect(400);
    await list('?limit=0').expect(400);
    await list('?cursor=next').expect(400);
  });

  it('refuses rather than guess a state when the database gives no time', async () => {
    seedRows();
    w.db.$queryRaw.mockResolvedValueOnce([]);
    const res = await list().expect(409);
    expect(res.body.code).toBe('APPROVER_CLOCK_UNAVAILABLE');
  });

  it('refuses the list of a school the caller does not administer', async () => {
    seedRows();
    const res = await request(app.getHttpServer())
      .get(`/access/schools/${SIBLING}/approvers`)
      .expect(403);
    expect(res.body.code).toBe('APPROVER_ISSUER_REQUIRED');
  });

  it('filters by one listed family', async () => {
    seedRows();
    w.nominated({
      id: '50000000-0000-4000-8000-000000000099',
      operations: ['school.named_approver.quiz.policy'],
    });
    const res = await list('?family=quiz.policy').expect(200);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].family).toBe('quiz.policy');
    await list('?family=report_cards').expect(400);
  });

  it.each([
    ['a person who is not an administrator', { sub: OTHER }],
    ['an impersonated session', { actorSub: OTHER }],
    ['a support impersonation session', { impersonationSessionId: 's' }],
    ['a caller with no tenant', { tenant_id: undefined }],
    ['a caller with no subject', { sub: undefined }],
    ['an administrator of another tenant', { tenant_id: FOREIGN }],
  ])('refuses %s', async (_label, as) => {
    seedRows();
    caller = { ...caller, ...as };
    const res = await list().expect((response) => {
      expect([403, 404]).toContain(response.status);
    });
    expect(res.body.items).toBeUndefined();
  });

  it.each([
    ['tenant', { tenant_id: undefined }],
    ['subject', { sub: undefined }],
  ])(
    'reads nothing for a caller with no %s: an absent value drops a predicate',
    async (_label, as) => {
      caller = { ...caller, ...as };
      await list().expect(403);
      expect(w.db.organizations.findFirst).not.toHaveBeenCalled();
      expect(w.db.access_grants.findMany).not.toHaveBeenCalled();
    },
  );

  it('refuses an administrator whose own profile is no longer active', async () => {
    w.db.profiles.rows[0].status = 'suspended';
    const res = await list().expect(403);
    expect(res.body.code).toBe('APPROVER_ISSUER_REQUIRED');
  });
});

describe('the page as it leaves the server (FR-032)', () => {
  it('drops every field the page and its rows do not declare', () => {
    expect(
      projectResponse(ApproverNominationPageDto, {
        items: [{ id: 'n-1', request_digest: 'internal', grant_key: 'k' }],
        next_cursor: null,
        tenant_id: TENANT,
      }),
    ).toEqual({ items: [{ id: 'n-1' }], next_cursor: null });
  });
});

describe('the routes in a release runtime (FR-030)', () => {
  const restricted = { ...process.env, NODE_ENV: 'production' };
  const context = (handler: string): ExecutionContext => {
    const {
      ApproverNominationsController: controller,
    }: typeof import('./approver-nominations.controller') = jest.requireActual(
      './approver-nominations.controller',
    );
    const method: unknown = Reflect.get(controller.prototype, handler);
    if (typeof method !== 'function') throw new Error(`no route ${handler}`);
    return Object.assign(Object.create(null) as ExecutionContext, {
      getHandler: () => method,
      getClass: () => controller,
    });
  };
  const env = process.env;
  afterEach(() => {
    process.env = env;
  });

  it.each(['list', 'name', 'withdraw'])(
    '%s claims no admission: both global release guards refuse it',
    async (handler) => {
      process.env = restricted;
      const admission = new ReleaseAdmissionGuard(new Reflector());
      expect(() => admission.canActivate(context(handler))).toThrow();
      const operation = new ReleaseOperationGuard(
        new Reflector(),
        Object.assign(Object.create(null), {
          isDisabledFresh: () => Promise.resolve(false),
        }),
        Object.assign(Object.create(null), {
          isCompiledTypedOperation: () => false,
        }),
      );
      await expect(
        operation.canActivate(context(handler)),
      ).rejects.toMatchObject({ code: 'RELEASE.OPERATION.DISABLED' });
    },
  );
});
