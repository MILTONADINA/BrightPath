/**
 * Feature 32, stored-grant admission (PROVISIONAL), feature 30 FR-073: every
 * staff recruitment route through the SHIPPED module and the real RolesGuard
 * and capability guards. Only the database and the session are replaced, and no
 * `user_roles` row exists for anyone. Guards run before validation, so an empty
 * write answered 400 was admitted; a refused one is answered 403.
 */
import { Module, ValidationPipe, type INestApplication } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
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
import { RecruitmentModule } from './recruitment.module';

jest.setTimeout(120_000);

@Module({
  providers: [
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    },
  ],
})
class ValidationModule {}

const ID = '40000000-0000-4000-8000-000000000001';

type Verb = 'get' | 'post' | 'patch';
type Route = [Verb, string, string];

const REVIEW = 'recruitment.application.review';
const PUBLISH = 'recruitment.requisition.publish';
const ISSUE = 'recruitment.offer.issue';

/** [method, path under /recruitment, the capability that admits] */
const ROUTES: Route[] = [
  ['post', 'policies', 'recruitment.policy.manage'],
  ['post', `policies/${ID}/publish`, 'recruitment.policy.manage'],
  ['get', 'policies', 'recruitment.policy.manage'],
  ['post', 'requisitions', PUBLISH],
  ['patch', `requisitions/${ID}`, PUBLISH],
  ['post', `requisitions/${ID}/publish`, PUBLISH],
  ['post', `requisitions/${ID}/supersede`, PUBLISH],
  ['get', `requisitions/${ID}/checklist`, PUBLISH],
  ['get', `requisitions/${ID}/review-status`, PUBLISH],
  ['get', 'requisitions', REVIEW],
  ['get', 'requisitions', PUBLISH],
  ['get', `requisitions/${ID}/applications`, REVIEW],
  ['post', `requisitions/${ID}/applications`, REVIEW],
  ['post', `applications/${ID}/corrections`, REVIEW],
  ['post', `applications/${ID}/withdrawals`, REVIEW],
  ['get', `applications/${ID}/packet`, REVIEW],
  ['get', `applications/${ID}/completeness`, REVIEW],
  ['post', `decisions/${ID}/appeals`, REVIEW],
  ['get', `decisions/${ID}/appeals`, REVIEW],
  ['post', `applications/${ID}/assessments`, 'recruitment.interview.score'],
  ['post', `applications/${ID}/accommodations`, 'recruitment.interview.score'],
  ['post', `applications/${ID}/checks`, 'recruitment.check.manage'],
  ['get', `applications/${ID}/checks`, 'recruitment.check.manage'],
  [
    'post',
    `applications/${ID}/checks/${ID}/disputes`,
    'recruitment.check.manage',
  ],
  [
    'post',
    `applications/${ID}/checks/${ID}/dispute-resolutions`,
    'recruitment.check.manage',
  ],
  ['post', `applications/${ID}/decisions`, 'recruitment.decision.record'],
  ['post', `offers/${ID}/conversion`, 'recruitment.conversion.complete'],
  [
    'post',
    `offers/${ID}/conversion/abandon`,
    'recruitment.conversion.complete',
  ],
  ['post', 'offers', ISSUE],
  ['post', `offers/${ID}/accept`, ISSUE],
  ['post', `offers/${ID}/reject`, ISSUE],
  ['post', `offers/${ID}/withdraw`, 'recruitment.offer.withdraw'],
  ['post', `offers/${ID}/deliveries`, ISSUE],
  ['get', 'offers', ISSUE],
  ['get', `staff-options?organization_id=${SCHOOL}`, PUBLISH],
  ['get', `applications/${ID}/decisions`, REVIEW],
  ['get', `applications/${ID}/decisions`, 'recruitment.decision.record'],
  ['get', `offers/intents/${ID}`, ISSUE],
];

const NEEDS_SECOND_FACTOR = new Set([
  'recruitment.policy.manage',
  PUBLISH,
  'recruitment.decision.record',
  'recruitment.conversion.complete',
  ISSUE,
  'recruitment.offer.withdraw',
]);

/** PERSON is staff of SCHOOL and holds only what each test stores. */
function world(secondFactor = true): GrantWorld {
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
  // The provider-owned elevation read of this session.
  w.db.$queryRaw = () =>
    Promise.resolve(
      secondFactor
        ? [
            {
              factor_id: 'factor-1',
              elevated_at: new Date(),
              principal_epoch: 1,
              has_verified_factor: true,
            },
          ]
        : [],
    );
  return w;
}

describe('recruitment staff routes admit a stored grant only', () => {
  let app: INestApplication | undefined;
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  const send = async (
    w: GrantWorld,
    [verb, path]: Route,
    user: Record<string, unknown> = {},
  ) => {
    app = await moduleOver(w, [RecruitmentModule, ValidationModule], {
      sessionId: 'session-1',
      ...user,
    });
    return request(app.getHttpServer())[verb](`/recruitment/${path}`);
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

    it.each<[string, (w: GrantWorld) => unknown, Record<string, unknown>]>([
      ['no grant', () => undefined, {}],
      [
        'a grant for another school only',
        (w) => w.named(capability, { organization_id: SIBLING }),
        {},
      ],
      [
        'a support session',
        (w) => w.named(capability),
        {
          actorSub: '30000000-0000-4000-8000-000000000009',
          impersonationSessionId: '50000000-0000-4000-8000-000000000001',
        },
      ],
    ])('refuses %s', async (_label, arrange, user) => {
      const w = world();
      arrange(w);
      const response = await send(w, route, user);
      expect(response.status).toBe(403);
    });

    if (NEEDS_SECOND_FACTOR.has(capability)) {
      it('asks for the second factor', async () => {
        const w = world(false);
        w.named(capability);
        const response = await send(w, route);
        expect(response.status).toBe(403);
        expect(JSON.stringify(response.body)).toContain('STEP_UP');
      });
    }
  });

  it("does not list another school's policies to a holder", async () => {
    const w = world();
    w.named('recruitment.policy.manage');
    const response = await send(w, [
      'get',
      `policies?organization_id=${SIBLING}`,
      'recruitment.policy.manage',
    ]);
    expect([403, 404]).toContain(response.status);
  });
});
