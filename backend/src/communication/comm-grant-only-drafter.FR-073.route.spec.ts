/**
 * Feature 09 audience lifecycle (J009, PROVISIONAL): a person with
 * `access_grants` rows only (no `user_roles` row) picks members and drafts over
 * the real guard chain and the module's own grant binding. Only the session
 * (with its second factor) and the database are replaced.
 */
import {
  Logger,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import {
  adoptCarriedSnapshot,
  carrySnapshot,
  type RequestAuthorizationSnapshot,
} from '../auth/request-authorization-snapshot.helper';
import {
  grantWorld,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  type GrantWorld,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { CommAudienceModule } from './audiences/comm-audience.module';

jest.setTimeout(300_000);

const LINK = '50000000-0000-4000-8000-000000000001';
const DRAFTS = '/communication/audiences/drafts';

describe('FR-073 a grant-only drafter', () => {
  let app: INestApplication | undefined;
  let world: GrantWorld;

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  beforeEach(() => {
    world = grantWorld({
      conversation_participants: [
        {
          id: 'p1',
          tenant_id: TENANT,
          conversation_id: '40000000-0000-4000-8000-000000000001',
          user_id: PERSON,
          left_at: null,
        },
      ],
      conversations: [
        {
          id: '40000000-0000-4000-8000-000000000001',
          tenant_id: TENANT,
          title: 'Term notices',
          created_at: new Date('2026-01-02T00:00:00Z'),
          conversation_participants: [
            { tenant_id: TENANT, user_id: PERSON, left_at: null },
          ],
          _count: { conversation_participants: 3 },
        },
        {
          id: '40000000-0000-4000-8000-000000000002',
          tenant_id: TENANT,
          title: 'Not mine',
          created_at: new Date('2026-01-03T00:00:00Z'),
          conversation_participants: [],
          _count: { conversation_participants: 2 },
        },
      ],
      communication_language_activations: [
        { id: 'l1', tenant_id: TENANT, language_code: 'en' },
      ],
      comm_recipient_relationships: [
        {
          id: LINK,
          tenant_id: TENANT,
          purpose: 'guardian_messaging',
          state: 'established',
          effective_from: new Date('2020-01-01T00:00:00Z'),
          effective_to: null,
          learner_ref: 'learner',
          person_ref: 'guardian',
        },
      ],
      students: [
        {
          id: 'learner',
          tenant_id: TENANT,
          organization_id: SCHOOL,
          deleted_at: null,
        },
      ],
      guardians: [{ id: 'guardian', tenant_id: TENANT }],
    });
  });
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });
  afterAll(() => jest.restoreAllMocks());

  async function server(secondFactor = true, session: object = {}) {
    const module = await Test.createTestingModule({
      imports: [CommAudienceModule],
    })
      .useMocker((token) => (typeof token === 'function' ? {} : undefined))
      .overrideProvider(PrismaService)
      .useValue(world.db)
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context
            .switchToHttp()
            .getRequest<{ user: { sub: string; tenant_id: string } }>();
          req.user = { sub: PERSON, tenant_id: TENANT, ...session };
          carrySnapshot(req.user, {
            kind: 'request',
            subjectId: PERSON,
            mfa: { sessionProven: secondFactor },
          } satisfies Partial<RequestAuthorizationSnapshot> as RequestAuthorizationSnapshot);
          adoptCarriedSnapshot(req);
          return true;
        },
      })
      .compile();
    app = module.createNestApplication();
    await app.init();
    return app.getHttpServer() as Parameters<typeof request>[0];
  }

  const draft = (organization_id = SCHOOL) => ({
    intent_id: '80000000-0000-4000-8000-000000000001',
    organization_id,
    conversation_id: '40000000-0000-4000-8000-000000000001',
    purpose: 'guardian_messaging',
    locale: 'en',
    member_relationship_ids: [LINK],
    reason: 'Term notices',
  });
  const candidates = `/communication/audiences/member-candidates?organization_id=${SCHOOL}&purpose=guardian_messaging`;

  it('picks members and drafts with the named grant alone', async () => {
    world.named('communication.dispatch');
    const http = await server();
    await request(http).get(candidates).expect(200);
    await request(http)
      .post(DRAFTS)
      .set('Idempotency-Key', draft().intent_id)
      .send(draft())
      .expect(201);
    expect(world.rows('comm_audience_drafts')).toHaveLength(1);
  });

  it('refuses without the second factor the capability requires', async () => {
    world.named('communication.dispatch');
    const http = await server(false);
    await request(http).get(candidates).expect(403);
    await request(http)
      .post(DRAFTS)
      .set('Idempotency-Key', draft().intent_id)
      .send(draft())
      .expect(403);
  });

  it('refuses a support session that holds the grant', async () => {
    world.named('communication.dispatch');
    const http = await server(true, {
      actorSub: '30000000-0000-4000-8000-000000000009',
      impersonationSessionId: '50000000-0000-4000-8000-000000000001',
    });
    await request(http).get(candidates).expect(403);
    await request(http)
      .post(DRAFTS)
      .set('Idempotency-Key', draft().intent_id)
      .send(draft())
      .expect(403);
    expect(world.rows('comm_audience_drafts')).toHaveLength(0);
  });

  it.each([
    ['no grant', undefined],
    ['a grant at a sibling school', { organization_id: SIBLING }],
  ])('refuses %s', async (_label, grant) => {
    if (grant) world.named('communication.dispatch', grant);
    const http = await server();
    await request(http).get(candidates).expect(403);
    await request(http)
      .post(DRAFTS)
      .set('Idempotency-Key', draft().intent_id)
      .send(draft())
      .expect(403);
    expect(world.rows('comm_audience_drafts')).toHaveLength(0);
  });

  const conversations = `/communication/audiences/conversation-candidates?organization_id=${SCHOOL}`;

  it("lists only the drafter's conversations: id, title and member count", async () => {
    world.named('communication.dispatch');
    const http = await server();
    const response = await request(http).get(conversations).expect(200);
    expect((response.body as { items: unknown[] }).items).toEqual([
      {
        id: '40000000-0000-4000-8000-000000000001',
        title: 'Term notices',
        member_count: 3,
      },
    ]);
  });

  it.each([
    ['no grant', false, true, {}],
    ['no second factor', true, false, {}],
    [
      'a support session',
      true,
      true,
      { impersonationSessionId: '50000000-0000-4000-8000-000000000001' },
    ],
  ])(
    'refuses the conversation list with %s',
    async (_label, granted, secondFactor, session) => {
      if (granted) world.named('communication.dispatch');
      const http = await server(secondFactor, session);
      await request(http).get(conversations).expect(403);
    },
  );
});
