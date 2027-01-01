import {
  adoptCarriedSnapshot,
  carrySnapshot,
} from '../../auth/request-authorization-snapshot.helper';
/**
 * features/feature-09 FR-024.b: the case decides the school. Real guard chain;
 * only the session and the database are replaced. The moderator holds
 * `access_grants` rows only (no `user_roles` row).
 */
import {
  Logger,
  Module,
  type CanActivate,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { IdempotencyInterceptor } from '../../common/interceptors/idempotency.interceptor';
import { MfaPolicyGuard } from '../../auth/mfa-policy.guard';
import { CommunicationModule } from '../communication.module';
import {
  caseWorld,
  moduleOver,
  AUTHOR,
  MODERATOR,
  SCHOOL,
  SIBLING,
  OTHER_PERSON,
  OTHER_TENANT,
  type CaseWorld,
  type Row,
} from './fr-024b-case-school.spec-helper';
import { SessionSecondFactorModule } from '../../auth/role-grants/session-second-factor';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  CommModerationAppealOutcomeDto,
  CommModerationRestrictDto,
} from '../dto/comm-moderation.dto';

jest.setTimeout(300_000);

const TRIAGE = 'communication.moderation.triage';
const VIEW = 'communication.moderation.view';
const DECIDE = 'communication.moderation.decide';
const LIST = '/communication/moderation/cases';

describe('FR-024.b the case decides the school', () => {
  let app: INestApplication | undefined;
  let world: CaseWorld;

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });
  beforeEach(() => {
    world = caseWorld();
  });
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });
  afterAll(() => jest.restoreAllMocks());

  const server = async (user: Row = {}) => {
    await app?.close();
    app = await moduleOver(world, [CommunicationModule], user);
    return request(app.getHttpServer() as Parameters<typeof request>[0]);
  };
  // Global guards run before the controller's SupabaseGuard; the session is
  // supplied first, as the bearer or cookie intake does in production.
  const withGlobalChain = async (user: Row = {}) => {
    await app?.close();
    const session: CanActivate = {
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: Row }>().user = {
          sub: MODERATOR,
          tenant_id: world.tenant,
          sessionId: 'session-1',
          ...user,
        };
        return true;
      },
    };
    @Module({
      providers: [
        { provide: APP_GUARD, useValue: session },
        { provide: APP_GUARD, useClass: MfaPolicyGuard },
        { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
      ],
    })
    class GlobalChain {}
    app = await moduleOver(
      world,
      [SessionSecondFactorModule, CommunicationModule, GlobalChain],
      {
        sessionId: 'session-1',
        ...user,
      },
    );
    return request(app.getHttpServer() as Parameters<typeof request>[0]);
  };
  const list = async (user: Row = {}) => (await server(user)).get(LIST);
  const open = async (id: string, user: Row = {}) =>
    (await server(user)).get(`${LIST}/${id}`);
  const triage = async (id: string, user: Row = {}) =>
    (await server(user))
      .post(`${LIST}/${id}/triage`)
      .send({ intent_id: randomUUID(), outcome: 'accept', reasons: 'seen' });
  const listed = (body: { data: { report_id: string }[] }) =>
    body.data.map((row) => row.report_id);
  const grantAll = (organization_id = SCHOOL) => {
    world.named(TRIAGE, { organization_id });
    world.named(VIEW, { organization_id });
  };

  it('admits a stored holder at the conversation school: list, open, triage', async () => {
    grantAll();
    const id = world.report({ conversationSchool: SCHOOL });
    const page = await list();
    expect(page.status).toBe(200);
    expect(listed(page.body)).toEqual([id]);
    expect((await open(id)).status).toBe(200);
    expect((await triage(id)).status).toBe(201);
    expect(world.rows('comm_moderation_steps')).toHaveLength(1);
  });

  it('refuses a person with no moderation grant before reading a case', async () => {
    const id = world.report({ conversationSchool: SCHOOL });
    expect((await list()).status).toBe(403);
    expect((await open(id)).status).toBe(403);
    expect((await triage(id)).status).toBe(403);
    expect(world.rows('comm_moderation_steps')).toEqual([]);
  });

  it('a grant at another school opens nothing', async () => {
    grantAll(SIBLING);
    const id = world.report({ conversationSchool: SCHOOL });
    const page = await list();
    expect(page.status).toBe(200);
    expect(listed(page.body)).toEqual([]);
    expect((await open(id)).status).toBe(404);
    expect((await triage(id)).status).toBe(404);
    expect(world.rows('comm_moderation_steps')).toEqual([]);
  });

  it('the conversation school decides over the author school', async () => {
    grantAll(SIBLING);
    world.staffOf(AUTHOR, SIBLING);
    const id = world.report({ conversationSchool: SCHOOL });
    expect(listed((await list()).body)).toEqual([]);
    expect((await open(id)).status).toBe(404);
  });

  it('a conversation with no school belongs to the author school at the time of sending', async () => {
    grantAll(SIBLING);
    world.staffOf(AUTHOR, SIBLING);
    // Started at SCHOOL only after the message was sent.
    world.staffOf(AUTHOR, SCHOOL, { effective_from: new Date() });
    const id = world.report({ conversationSchool: null });
    expect(listed((await list()).body)).toEqual([id]);
    expect((await open(id)).status).toBe(200);
  });

  it('a learner author belongs to the school of the learner record', async () => {
    grantAll();
    world.learnerOf(AUTHOR, SCHOOL);
    const id = world.report({ conversationSchool: null });
    expect(listed((await list()).body)).toEqual([id]);
  });

  it.each<[string, (w: CaseWorld) => void]>([
    ['the author had no school', () => undefined],
    [
      'the author was at two schools',
      (w) => {
        w.staffOf(AUTHOR, SCHOOL);
        w.staffOf(AUTHOR, SIBLING);
      },
    ],
    [
      'the author grant was revoked before sending',
      (w) => w.revoke(w.staffOf(AUTHOR, SCHOOL), new Date('2021-01-01')),
    ],
  ])(
    'no school derivable (%s): refused to every holder',
    async (_n, arrange) => {
      grantAll(SCHOOL);
      arrange(world);
      const id = world.report({ conversationSchool: null });
      expect(listed((await list()).body)).toEqual([]);
      expect((await open(id)).status).toBe(404);
      expect((await triage(id)).status).toBe(404);
    },
  );

  it('refuses a support session holding the grants', async () => {
    grantAll();
    const id = world.report({ conversationSchool: SCHOOL });
    const support = { actorSub: OTHER_PERSON };
    expect((await list(support)).status).toBe(403);
    expect((await open(id, support)).status).toBe(403);
    expect((await triage(id, support)).status).toBe(403);
    expect(world.rows('comm_moderation_steps')).toEqual([]);
  });

  it.each<[string, Row]>([
    ['reporter', { reporter: MODERATOR }],
    ['author', { author: MODERATOR }],
    ['participant', { participants: [MODERATOR] }],
    ['former participant', { former: [MODERATOR] }],
  ])('the %s never lists, opens or triages the case', async (_n, parts) => {
    grantAll();
    const id = world.report({ conversationSchool: SCHOOL, ...parts });
    expect(listed((await list()).body)).toEqual([]);
    expect((await open(id)).status).toBe(403);
    expect((await triage(id)).status).toBe(403);
    expect(world.rows('comm_moderation_steps')).toEqual([]);
  });

  it('counts the cases without a school for a grant approver only', async () => {
    grantAll();
    world.report({ conversationSchool: null });
    world.report({ conversationSchool: SCHOOL });
    expect((await list()).body.meta).not.toHaveProperty('without_school_count');
    world.grant({ role: 'school_administrator' });
    const page = await list();
    expect(page.body.meta.without_school_count).toBe(1);
    expect(page.body.data).toHaveLength(1);
  });

  it('the earliest member-add record decides, not a later one', async () => {
    grantAll(SIBLING);
    const id = world.report({ conversationSchool: SCHOOL });
    const [first] = world.rows('audit_logs');
    world.rows('audit_logs').push({
      ...first,
      id: randomUUID(),
      school_id: SIBLING,
      created_at: new Date(),
    });
    expect((await open(id)).status).toBe(404);
  });

  it('admits a stored holder to restrict on the global chain', async () => {
    world.named('communication.moderation.restrict');
    world.stepUp();
    const id = world.report({ conversationSchool: SCHOOL });
    const decision = randomUUID();
    world.rows('comm_moderation_steps').push({
      id: decision,
      tenant_id: world.tenant,
      report_id: id,
      seq: 1,
      kind: 'DECISION',
      outcome: 'violation',
      actor_id: OTHER_PERSON,
      reasons: 'x',
      created_at: new Date(),
    });
    const done = await (
      await withGlobalChain()
    )
      .post(`/communication/moderation/decisions/${decision}/restrictions`)
      .set('Idempotency-Key', randomUUID())
      .send({
        intent_id: randomUUID(),
        reasons: 'seen',
        scope: 'conversation_send',
        duration_hours: 1,
        conditions: 'x',
        notice: 'x',
      });
    expect(done.status).toBe(201);
  });

  // The appeal itself is the affected person's act and asks no grant.
  const acts: [string, (c: string, d: string) => [string, Row]][] = [
    ['decision', (c) => [`${LIST}/${c}/decision`, { outcome: 'violation' }]],
    [
      'appeal outcome',
      (c) => [`${LIST}/${c}/appeal-outcome`, { outcome: 'upheld' }],
    ],
    [
      'restriction',
      (_c, d) => [
        `/communication/moderation/decisions/${d}/restrictions`,
        {
          scope: 'conversation_send',
          duration_hours: 1,
          conditions: 'x',
          notice: 'x',
        },
      ],
    ],
    [
      'restoration',
      (_c, d) => [
        `/communication/moderation/decisions/${d}/restorations`,
        { remedies: [{ kind: 'participant_access', target_ref: AUTHOR }] },
      ],
    ],
  ];

  it.each(acts)(
    'the %s refuses no grant, another school and a support session',
    async (_name, act) => {
      const id = world.report({ conversationSchool: SCHOOL });
      const decision = randomUUID();
      world.rows('comm_moderation_steps').push({
        id: decision,
        tenant_id: world.tenant,
        report_id: id,
        seq: 1,
        kind: 'DECISION',
        outcome: 'violation',
        actor_id: OTHER_PERSON,
        reasons: 'x',
        created_at: new Date(),
      });
      const [path, body] = act(id, decision);
      world.stepUp();
      const send = async (user: Row = {}) =>
        (await withGlobalChain(user))
          .post(path)
          .set('Idempotency-Key', randomUUID())
          .send({ intent_id: randomUUID(), reasons: 'seen', ...body });
      const capabilities = [
        DECIDE,
        'communication.moderation.appeal.resolve',
        'communication.moderation.restrict',
        'communication.moderation.restore',
      ];

      expect((await send()).status).toBe(403);
      capabilities.forEach((c) => world.named(c, { organization_id: SIBLING }));
      expect((await send()).status).toBe(404);
      capabilities.forEach((c) => world.named(c, { organization_id: SCHOOL }));
      expect((await send({ actorSub: OTHER_PERSON })).status).toBe(403);
      expect(world.rows('comm_moderation_steps')).toHaveLength(1);
    },
  );

  it('a stale second factor refuses with the step-up, then the same intent is done once', async () => {
    grantAll();
    world.named(DECIDE);
    const id = world.report({ conversationSchool: SCHOOL });
    world.rows('comm_moderation_steps').push({
      id: randomUUID(),
      tenant_id: world.tenant,
      report_id: id,
      seq: 1,
      kind: 'TRIAGE',
      outcome: 'accept',
      actor_id: OTHER_PERSON,
      reasons: 'x',
      created_at: new Date(),
    });
    const http = await withGlobalChain();
    const intent = randomUUID();
    const decide = () =>
      http
        .post(`${LIST}/${id}/decision`)
        .set('Idempotency-Key', intent)
        .send({ intent_id: intent, outcome: 'violation', reasons: 'seen' });

    const refused = await decide();
    expect(refused.status).toBe(403);
    expect(JSON.stringify(refused.body)).toMatch(
      /SECURITY\.STEP_UP\.REQUIRED|MFA_REQUIRED/,
    );
    expect(world.rows('comm_moderation_steps')).toHaveLength(1);

    world.stepUp();
    expect((await decide()).status).toBe(201);
    expect((await decide()).status).toBe(201);
    expect(world.rows('comm_moderation_steps')).toHaveLength(2);
  });

  // FR-024.d: what was read, and the authority where it is written.
  const RESOLVE = 'communication.moderation.appeal.resolve';
  const step = (
    report_id: string,
    seq: number,
    kind: string,
    actor: string,
  ) => {
    const id = randomUUID();
    world.rows('comm_moderation_steps').push({
      id,
      tenant_id: world.tenant,
      report_id,
      seq,
      kind,
      outcome: kind === 'DECISION' ? 'violation' : 'accept',
      actor_id: actor,
      reasons: 'x',
      created_at: new Date(),
    });
    return id;
  };
  const appealed = (decider = OTHER_PERSON) => {
    const id = world.report({ conversationSchool: SCHOOL });
    const decision = step(id, 1, 'DECISION', decider);
    step(id, 2, 'APPEAL', AUTHOR);
    return { id, decision };
  };
  const post = (
    http: Awaited<ReturnType<typeof withGlobalChain>>,
    path: string,
    body: Row,
    intent: string = randomUUID(),
  ) =>
    http
      .post(path)
      .set('Idempotency-Key', intent)
      .send({ intent_id: intent, reasons: 'seen', ...body });
  const outcome = (id: string) => `${LIST}/${id}/appeal-outcome`;
  const steps = () => world.rows('comm_moderation_steps');

  it('admits a stored holder to resolve an appeal on the global chain', async () => {
    world.named(RESOLVE);
    world.stepUp();
    const { id } = appealed();
    const done = await post(await withGlobalChain(), outcome(id), {
      outcome: 'upheld',
      reviewed_version: 2,
    });
    expect(done.status).toBe(201);
    expect(steps()).toHaveLength(3);
    const audit = world
      .rows('audit_logs')
      .find((row) => row.resource_type === 'comm_moderation_step');
    expect(audit).toMatchObject({ user_id: MODERATOR, school_id: SCHOOL });
  });

  it('refuses the outcome of a version that is no longer current', async () => {
    world.named(RESOLVE);
    world.stepUp();
    const { id } = appealed();
    const refused = await post(await withGlobalChain(), outcome(id), {
      outcome: 'upheld',
      reviewed_version: 1,
    });
    expect(refused.status).toBe(409);
    expect(JSON.stringify(refused.body)).toContain('MODERATION_CASE_CHANGED');
    expect(steps()).toHaveLength(2);
  });

  it('refuses the decider both the outcome and the restriction', async () => {
    world.named(RESOLVE);
    world.named('communication.moderation.restrict');
    world.stepUp();
    const { id } = appealed(MODERATOR);
    const resolved = await post(await withGlobalChain(), outcome(id), {
      outcome: 'upheld',
      reviewed_version: 2,
    });
    expect(resolved.status).toBe(403);
    const open = world.report({ conversationSchool: SCHOOL });
    const decision = step(open, 1, 'DECISION', MODERATOR);
    const restricted = await post(
      await withGlobalChain(),
      `/communication/moderation/decisions/${decision}/restrictions`,
      {
        scope: 'conversation_send',
        duration_hours: 1,
        conditions: 'x',
        notice: 'x',
        reviewed_version: 1,
      },
    );
    expect(restricted.status).toBe(403);
    expect(steps()).toHaveLength(3);
  });

  it('refuses when the second factor ran out while the case was locked, and frees the intent', async () => {
    world.named(RESOLVE);
    world.stepUp();
    const { id } = appealed();
    const raw = (
      world.db as unknown as { $queryRaw: (...a: unknown[]) => unknown }
    ).$queryRaw;
    let lapsed = false;
    Object.assign(world.db, {
      $queryRaw: (query: { strings?: string[] }, ...values: unknown[]) => {
        const sql = (query.strings ?? []).join('?');
        if (sql.includes('pg_advisory_xact_lock')) lapsed = true;
        if (lapsed && sql.includes('auth_mfa_elevations'))
          return Promise.resolve([]);
        return raw(query, ...values);
      },
    });
    // The read of the factor comes after the lock, so make the lock first.
    const http = await withGlobalChain();
    const intent = randomUUID();
    const send = () =>
      post(
        http,
        outcome(id),
        { outcome: 'upheld', reviewed_version: 2 },
        intent,
      );
    const refused = await send();
    expect(refused.status).toBe(403);
    expect(steps()).toHaveLength(2);
    lapsed = false;
    Object.assign(world.db, { $queryRaw: raw });
    expect((await send()).status).toBe(201);
    expect(steps()).toHaveLength(3);
  });

  it('answers a stored response only to a grant that is still live', async () => {
    const grant = world.named(RESOLVE);
    world.stepUp();
    // The real table refuses a second reservation of one key.
    const keys = (world.db as unknown as Record<string, { create: unknown }>)
      .idempotency_keys;
    const create = keys.create as (a: { data: Row }) => Promise<Row>;
    keys.create = (a: { data: Row }) =>
      world.rows('idempotency_keys').some((row) => row.key === a.data.key)
        ? Promise.reject(Object.assign(new Error('unique'), { code: 'P2002' }))
        : create(a);
    const { id } = appealed();
    const http = await withGlobalChain();
    const intent = randomUUID();
    const send = (value = 'upheld') =>
      post(http, outcome(id), { outcome: value, reviewed_version: 2 }, intent);
    expect((await send()).status).toBe(201);
    expect((await send()).status).toBe(201);
    expect((await send('overturned')).status).toBe(409);
    const withoutHeader = await http.post(outcome(id)).send({
      intent_id: intent,
      reasons: 'seen',
      outcome: 'overturned',
      reviewed_version: 2,
    });
    expect(withoutHeader.status).toBe(409);
    world.revoke(grant as Row);
    expect((await send()).status).toBe(403);
    expect(steps()).toHaveLength(3);
  });

  it('requires the reviewed version on the outcome and the restriction', async () => {
    for (const dto of [
      CommModerationAppealOutcomeDto,
      CommModerationRestrictDto,
    ]) {
      const errors = await validate(plainToInstance(dto, {}));
      expect(errors.map((e) => e.property)).toContain('reviewed_version');
    }
  });

  it('the acting school narrows the list and the case of a two-school holder', async () => {
    grantAll(SCHOOL);
    grantAll(SIBLING);
    const here = world.report({ conversationSchool: SCHOOL });
    const there = world.report({ conversationSchool: SIBLING });
    const acting = { sub: MODERATOR, tenant_id: world.tenant };
    carrySnapshot(acting, {
      kind: 'request',
      subjectId: MODERATOR,
      leafSchoolId: SIBLING,
      mfa: { sessionProven: false },
    } as never);
    const http = async () => {
      await app?.close();
      const session: CanActivate = {
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest<{ user: object }>();
          req.user = acting;
          adoptCarriedSnapshot(req as never);
          return true;
        },
      };
      @Module({ providers: [{ provide: APP_GUARD, useValue: session }] })
      class Acting {}
      app = await moduleOver(world, [CommunicationModule, Acting], acting);
      return request(app.getHttpServer() as Parameters<typeof request>[0]);
    };
    const all = await (await http()).get(LIST);
    expect(listed(all.body as never)).toEqual([there]);
    expect((await (await http()).get(`${LIST}/${here}`)).status).toBe(404);
    expect((await (await http()).get(`${LIST}/${there}`)).status).toBe(200);
  });

  it('refuses a holder at two schools whose session has no single acting school', async () => {
    grantAll(SCHOOL);
    grantAll(SIBLING);
    const id = world.report({ conversationSchool: SCHOOL });
    expect((await (await withGlobalChain()).get(LIST)).status).toBe(403);
    expect((await (await withGlobalChain()).get(`${LIST}/${id}`)).status).toBe(
      403,
    );
  });

  it('refuses the appeal outcome to a role label with no grant, and across tenants', async () => {
    const { id } = appealed();
    const body = { outcome: 'upheld', reviewed_version: 2 };
    expect(
      (await post(await withGlobalChain(), outcome(id), body)).status,
    ).toBe(403);
    world.named(RESOLVE);
    const other = await post(
      await withGlobalChain({ tenant_id: OTHER_TENANT }),
      outcome(id),
      body,
    );
    expect(other.status).toBe(403);
    expect(world.rows('comm_moderation_steps')).toHaveLength(2);
  });
});
