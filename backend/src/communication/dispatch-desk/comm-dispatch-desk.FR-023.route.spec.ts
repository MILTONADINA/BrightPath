/**
 * features/feature-09 FR-023, send screen: a holder of the stored
 * communication.dispatch grant picks a published audience and the drafter's
 * message, reads who will not receive it, sends, and sees it in the sent list.
 * Controllers, guards, services, the stored grant reader, the session-factor
 * carrier and the live re-read are the real ones; SupabaseGuard supplies the
 * session.
 */
import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { academicSession } from '../../academic-publication/academic-factor.spec-helper';
import { matches } from '../../auth/role-grants/named-grant-route.spec-helper';
import { SessionSecondFactorModule } from '../../auth/role-grants/session-second-factor';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { COMM_CAPABILITY_GRANTS } from '../outbox/comm-capability-grants';
import { CommDispatchAcceptController } from '../outbox/comm-dispatch-accept.controller';
import { CommDispatchAcceptService } from '../outbox/comm-dispatch-accept.service';
import { CommDispatchCapabilityGuard } from '../outbox/comm-dispatch-capability.guard';
import { CommDispatchLiveAuthority } from '../outbox/comm-dispatch-live-authority';
import {
  AUDIENCE_REF,
  AUTHOR,
  CONVERSATION_REF,
  MESSAGE_REF,
  referenceFixture,
} from '../outbox/comm-dispatch-reference.spec-helper';
import {
  ACTOR,
  SCHOOL,
  TENANT,
  type Row,
} from '../outbox/comm-outbox-fake.spec-helper';
import { StoredCommCapabilityGrants } from '../outbox/comm-stored-grants';
import { CommDispatchDeskGuard } from './comm-dispatch-desk-access.helper';
import { CommDispatchDeskController } from './comm-dispatch-desk.controller';
import { CommDispatchDeskService } from './comm-dispatch-desk.service';

const SIBLING = '22222222-2222-4222-8222-2222222222ff';
const INTENT = 'dddddddd-dddd-4ddd-8ddd-dddddddddd11';

interface Grant {
  id: string;
  tenant_id: string;
  organization_id: string;
  principal_id: string;
  role: string | null;
  operations: string[];
}

const grant = (over: Partial<Grant> = {}): Grant[] => {
  const base = {
    tenant_id: TENANT,
    organization_id: SCHOOL,
    principal_id: ACTOR,
    ...over,
  };
  return [
    { ...base, id: 'role', role: 'teacher', operations: [] },
    {
      ...base,
      id: 'named',
      role: null,
      operations: ['communication.dispatch'],
    },
  ];
};

interface World {
  f: Awaited<ReturnType<typeof referenceFixture>>;
  grants: Grant[];
  revoked: string[];
  /** False ends the session's factor as the writing transaction reads it. */
  elevated: boolean;
  /** Runs while the send waits for the budget lock. */
  duringWait?: () => void;
}

type Where = Record<string, unknown>;

async function world(grants: Grant[] = grant()): Promise<World> {
  const f = await referenceFixture();
  const w: World = { f, grants, revoked: [], elevated: true };
  f.definitions[0].published_by = 'publisher';
  Object.assign(f.definitions[0], { version: 1, created_at: new Date() });
  Object.assign(f.sources[0], { created_at: new Date() });
  const add = (name: string, methods: Row) => {
    const tables = f.prisma as unknown as Record<string, Row>;
    tables[name] = { ...tables[name], ...methods };
  };
  Object.assign(f.prisma, {
    organizations: {
      findFirst: () => Promise.resolve({ id: SCHOOL }),
    },
    profiles: {
      findFirst: () => Promise.resolve({ status: 'active', archived_at: null }),
    },
    access_grants: {
      findMany: ({ where }: { where: Where }) =>
        Promise.resolve(
          w.grants
            .map((g) => ({
              scope_kind: 'SCHOOL',
              status: 'ACTIVE',
              purposes: [],
              delegable: false,
              mfa_condition: 'REQUIRED',
              effective_from: new Date(0),
              effective_to: null,
              ...g,
            }))
            .filter((g) => matches(g, where)),
        ),
    },
    access_grant_revocations: {
      findMany: () =>
        Promise.resolve(w.revoked.map((grant_id) => ({ grant_id }))),
    },
    conversations: {
      findMany: () =>
        Promise.resolve([{ id: CONVERSATION_REF, title: 'Class 4 parents' }]),
    },
  });
  add('comm_dispatch_audiences', {
    findMany: ({ where }: { where: Where }) =>
      Promise.resolve(
        where.supersedes_audience_id
          ? []
          : f.definitions.filter(
              (row) =>
                row.organization_id === where.organization_id &&
                row.sender_principal_id !==
                  (where.sender_principal_id as { not: string }).not,
            ),
      ),
    count: () => Promise.resolve(f.definitions.length),
  });
  add('comm_dispatch_audience_members', {
    count: () => Promise.resolve(f.members.length),
  });
  add('conversation_messages', { count: () => Promise.resolve(1) });
  add('comm_messages', {
    findMany: ({ where }: { where: Where }) =>
      Promise.resolve(
        f.messages
          .filter((row) => row.organization_id === where.organization_id)
          .map((row) => ({ created_at: new Date(), ...row })),
      ),
    count: () => Promise.resolve(f.messages.length),
  });
  add('comm_outbox', {
    groupBy: () =>
      Promise.resolve(
        f.outbox.map((row) => ({
          message_id: row.message_id,
          state: row.state,
          _count: { _all: 1 },
        })),
      ),
  });
  // The session's factor, and what happens while the budget lock is awaited.
  const original = f.prisma.$transaction as (
    fn: (tx: Row) => Promise<unknown>,
  ) => Promise<unknown>;
  Object.assign(f.prisma, {
    $transaction: (fn: (tx: Row) => Promise<unknown>) =>
      original((tx) => {
        const raw = tx.$queryRaw as (q: unknown) => Promise<unknown>;
        return fn({
          ...tx,
          $queryRaw: async (q: { sql?: string } | string[]) => {
            const sql = Array.isArray(q) ? q.join(' ') : (q.sql ?? '');
            if (sql.includes('auth_mfa_elevations'))
              return w.elevated
                ? [
                    {
                      factor_id: 'factor',
                      elevated_at: new Date(),
                      principal_epoch: 1,
                      has_verified_factor: true,
                    },
                  ]
                : [];
            const result = await raw(q);
            if (sql.includes('communication_sms_budget_policies'))
              w.duringWait?.();
            return result;
          },
        });
      }),
  });
  return w;
}

async function app(
  w: World,
  user: Row,
  proven: boolean,
): Promise<INestApplication<App>> {
  const moduleRef = await Test.createTestingModule({
    imports: [SessionSecondFactorModule],
    controllers: [CommDispatchAcceptController, CommDispatchDeskController],
    providers: [
      CommDispatchAcceptService,
      CommDispatchCapabilityGuard,
      CommDispatchLiveAuthority,
      CommDispatchDeskService,
      CommDispatchDeskGuard,
      { provide: PrismaService, useValue: w.f.prisma },
      { provide: COMM_CAPABILITY_GRANTS, useClass: StoredCommCapabilityGrants },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: {
        switchToHttp: () => { getRequest: () => Row };
      }) => {
        const req = context.switchToHttp().getRequest();
        req.user = user;
        academicSession(
          req,
          String(user.sub),
          String(user.tenant_id),
          proven ? 'live' : 'missing',
        );
        return true;
      },
    })
    .compile();
  const nest = moduleRef.createNestApplication<INestApplication<App>>();
  nest.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
  await nest.init();
  return nest;
}

const PERSON = { sub: ACTOR, tenant_id: TENANT, sessionId: 'session' };

async function call(
  w: World,
  run: (server: App) => request.Test,
  user: Row = PERSON,
  proven = true,
) {
  const nest = await app(w, user, proven);
  try {
    return await run(nest.getHttpServer());
  } finally {
    await nest.close();
  }
}

const desk = (path: string) => (server: App) =>
  request(server).get(`/communication/dispatch-desk/${path}`);
const q = `organization_id=${SCHOOL}`;
const previewPath = `preview?${q}&audience_ref=${AUDIENCE_REF}&message_ref=${MESSAGE_REF}`;

const digestOf = async (w: World) =>
  (await call(w, desk(previewPath))).body.reviewed_digest as string;

const send = (reviewed_digest: string) => (server: App) =>
  request(server)
    .post('/communication/dispatches')
    .set('Idempotency-Key', INTENT)
    .send({
      intent_id: INTENT,
      audience_ref: AUDIENCE_REF,
      message_ref: MESSAGE_REF,
      channels: ['sms'],
      reviewed_digest,
    });

describe('send screen, a person holding only communication.dispatch', () => {
  it('walks from the audience list to the sent list', async () => {
    const w = await world();
    const audiences = await call(w, desk(`audiences?${q}`));
    expect(audiences.status).toBe(200);
    expect(audiences.body.items).toEqual([
      expect.objectContaining({
        id: AUDIENCE_REF,
        conversation_title: 'Class 4 parents',
        member_count: 2,
      }),
    ]);
    const messages = await call(
      w,
      desk(`messages?${q}&audience_ref=${AUDIENCE_REF}`),
    );
    expect(messages.body.items).toEqual([
      expect.objectContaining({
        id: MESSAGE_REF,
        excerpt: 'Meeting tomorrow',
      }),
    ]);
    const preview = await call(w, desk(previewPath));
    expect(preview.body).toMatchObject({
      body: 'Meeting tomorrow',
      members: 2,
      will_receive: 2,
      will_not_receive: 0,
    });
    const sent = await call(w, send(preview.body.reviewed_digest));
    expect(sent.status).toBe(202);
    const list = await call(w, desk(`sent?${q}`));
    expect(list.body.items).toEqual([
      expect.objectContaining({
        dispatch_ref: INTENT,
        recipients: expect.objectContaining({ pending: 2 }),
      }),
    ]);
    const after = await call(
      w,
      desk(`messages?${q}&audience_ref=${AUDIENCE_REF}`),
    );
    expect(after.body.items).toEqual([]);
  });

  it('says why a member will not receive it', async () => {
    const w = await world();
    w.f.participants.splice(1, 1);
    const preview = await call(w, desk(previewPath));
    expect(preview.body).toMatchObject({
      will_receive: 1,
      will_not_receive: 1,
      reasons: expect.objectContaining({ not_in_conversation: 1 }),
    });
  });

  it.each([
    ['no grant', [] as Grant[], PERSON, true],
    ['a school label only', grant().slice(0, 1), PERSON, true],
    ['another school', grant({ organization_id: SIBLING }), PERSON, true],
    ['another tenant', grant({ tenant_id: 'other' }), PERSON, true],
    [
      'a support session',
      grant(),
      { ...PERSON, impersonationSessionId: 'support' },
      true,
    ],
    ['a session without the second factor', grant(), PERSON, false],
    [
      'the drafter',
      grant({ principal_id: AUTHOR }),
      { ...PERSON, sub: AUTHOR },
      true,
    ],
  ])('refuses %s', async (_case, grants, user, proven) => {
    const w = await world(grants);
    const preview = await call(w, desk(previewPath), user, proven);
    expect(preview.status).toBe(403);
    const sent = await call(w, send('0'.repeat(64)), user, proven);
    expect(sent.status).toBe(403);
    expect(w.f.outbox).toHaveLength(0);
  });

  it('refuses words edited after the preview, writing nothing', async () => {
    const w = await world();
    const digest = await digestOf(w);
    w.f.sources[0].content = 'Meeting cancelled';
    const sent = await call(w, send(digest));
    expect(sent.status).toBe(409);
    expect(w.f.outbox).toHaveLength(0);
    const again = await call(w, send(await digestOf(w)));
    expect(again.status).toBe(202);
  });

  it('refuses a grant revoked while the send waits for its lock', async () => {
    const w = await world();
    const digest = await digestOf(w);
    w.duringWait = () => {
      w.revoked = ['role', 'named'];
    };
    const sent = await call(w, send(digest));
    expect(sent.status).toBe(403);
    expect(w.f.outbox).toHaveLength(0);
  });

  it('refuses a factor that ran out during the wait, then accepts', async () => {
    const w = await world();
    const digest = await digestOf(w);
    w.duringWait = () => {
      w.elevated = false;
    };
    const refused = await call(w, send(digest));
    expect(refused.status).toBe(403);
    expect(w.f.outbox).toHaveLength(0);
    w.duringWait = undefined;
    w.elevated = true;
    expect((await call(w, send(digest))).status).toBe(202);
  });

  it('asks the live grant again before it answers a stored send', async () => {
    const w = await world();
    const digest = await digestOf(w);
    expect((await call(w, send(digest))).status).toBe(202);
    w.revoked = ['role', 'named'];
    expect((await call(w, send(digest))).status).toBe(403);
  });

  it('marks its refusals as having written nothing', async () => {
    const w = await world();
    const service = new CommDispatchAcceptService(
      w.f.prisma as unknown as PrismaService,
      { isGranted: () => Promise.resolve(true) },
      new CommDispatchLiveAuthority(),
    );
    await expect(
      service.accept(
        TENANT,
        ACTOR,
        {
          intent_id: INTENT,
          audience_ref: AUDIENCE_REF,
          message_ref: MESSAGE_REF,
          channels: ['sms'],
          reviewed_digest: '0'.repeat(64),
        },
        'session',
      ),
    ).rejects.toMatchObject({ provenNoEffect: true });
  });
});
