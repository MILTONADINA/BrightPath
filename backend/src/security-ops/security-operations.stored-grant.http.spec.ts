/**
 * Feature 33 FR-007, feature 30 FR-073 (PROVISIONAL): the capability-guarded
 * security routes through the SHIPPED module. Only the database and the session
 * are replaced, and no `user_roles` row exists for anyone. Guards run before
 * validation, so an empty write answered 400 was admitted.
 */
import {
  Module,
  ValidationPipe,
  type CanActivate,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { APP_GUARD, APP_PIPE } from '@nestjs/core';
import request from 'supertest';
import {
  grantWorld,
  moduleOver,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  type GrantWorld,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { requestAuthorizationSnapshot } from '../auth/request-authorization-snapshot.helper';
import { SecurityOpsModule } from './security-ops.module';

jest.setTimeout(120_000);

let current: GrantWorld;
let session: Record<string, unknown> = {};

// The session half of the stub: the shipped bearer strategy attaches the
// request's authorization snapshot while it authenticates.
class SessionSnapshot implements CanActivate {
  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<{ user?: object }>();
    req.user = { ...session };
    await requestAuthorizationSnapshot(current.db as never, req, {
      subjectId: PERSON,
      sessionId: 'session-1',
    });
    return true;
  }
}

@Module({
  providers: [
    { provide: APP_GUARD, useClass: SessionSnapshot },
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({ whitelist: true, transform: true }),
    },
  ],
})
class ValidationModule {}

const ID = '40000000-0000-4000-8000-000000000001';
const SUPPORT = {
  actorSub: '30000000-0000-4000-8000-000000000009',
  impersonationSessionId: '50000000-0000-4000-8000-000000000001',
};

type Route = ['get' | 'post', string, string];

const ROUTES: Route[] = [
  ['get', 'visitor-entries', 'security.visitor.record'],
  ['post', 'visitor-entries', 'security.visitor.record'],
  ['get', 'work-orders', 'facility.workorder.manage'],
  ['post', 'work-orders', 'facility.workorder.manage'],
  ['get', 'round-assignments', 'security.round.record'],
  ['post', `rounds/${ID}/observations`, 'security.round.record'],
  ['get', `incidents/${ID}`, 'security.incident.record'],
];

function world(): GrantWorld {
  const w = grantWorld({
    profiles: [
      {
        id: PERSON,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        status: 'active',
        archived_at: null,
      },
    ],
  });
  w.db.$queryRaw = () =>
    Promise.resolve([{ epoch_ms: Date.now(), isolation: 'read committed' }]);
  return w;
}

describe('capability-guarded security routes admit a stored grant only', () => {
  let app: INestApplication | undefined;
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  const send = async (
    w: GrantWorld,
    [verb, path]: Route,
    user: object = {},
  ) => {
    current = w;
    session = { sub: PERSON, tenant_id: TENANT, ...user };
    app = await moduleOver(w, [SecurityOpsModule, ValidationModule], user);
    return request(app.getHttpServer())[verb](`/security-ops/${path}`);
  };

  describe.each(ROUTES)('%s %s (%s)', (...route) => {
    const capability = route[2];

    it('admits a holder of the stored grant', async () => {
      const w = world();
      w.named(capability);
      const response = await send(w, route);
      expect([200, 400, 404]).toContain(response.status);
      expect(w.rows('user_roles')).toEqual([]);
    });

    it.each<[string, (w: GrantWorld) => unknown, object]>([
      ['no grant', () => undefined, {}],
      [
        'a grant for another school only',
        (w) => w.named(capability, { organization_id: SIBLING }),
        {},
      ],
      ['a support session', (w) => w.named(capability), SUPPORT],
    ])('refuses %s', async (_label, arrange, user) => {
      const w = world();
      arrange(w);
      expect((await send(w, route, user)).status).toBe(403);
    });
  });

  // security.incident.review demands a second factor of this session.
  describe.each<Route>([
    ['get', `incidents/${ID}`, 'security.incident.review'],
    ['post', `incidents/${ID}/actors`, 'security.incident.review'],
  ])('%s %s (%s, second factor)', (...route) => {
    it.each<[string, boolean, number[]]>([
      ['admits a session that proved one', true, [200, 400, 404]],
      ['refuses a session that proved none', false, [403]],
    ])('%s', async (_label, proven, expected) => {
      const w = world();
      w.named(route[2]);
      w.db.$queryRaw = () =>
        Promise.resolve([
          {
            epoch_ms: Date.now(),
            isolation: 'read committed',
            factor_id: proven ? 'factor-1' : null,
            elevated_at: proven ? new Date() : null,
            principal_epoch: 1,
            has_verified_factor: true,
          },
        ]);
      const response = await send(w, route, { sessionId: 'session-1' });
      expect(expected).toContain(response.status);
    });
  });

  // The role door of these routes has no grant door: a grant-only holder is
  // refused there today. Pinned so that opening it is a reviewed change.
  it.each<Route>([
    ['get', 'rounds', 'security.round.record'],
    ['post', 'incidents', 'security.incident.record'],
  ])(
    '%s %s behind RolesGuard refuses a grant-only holder',
    async (...route) => {
      const w = world();
      w.named(route[2]);
      expect((await send(w, route)).status).toBe(403);
    },
  );
});
