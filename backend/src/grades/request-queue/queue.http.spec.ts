import { randomUUID } from 'node:crypto';
import {
  type CanActivate,
  type ExecutionContext,
  type INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuditService } from '../../audit/audit.service';
import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import {
  grantWorld,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { Reflector } from '@nestjs/core';
import { IdempotencyInterceptor } from '../../common/interceptors/idempotency.interceptor';
import { PrismaService } from '../../prisma/prisma.service';
import { OwnTranscriptRequestsController } from './own.controller';
import { TranscriptRequestMoveController } from './move.controller';
import { TranscriptRequestQueueController } from './queue.controller';
import { TranscriptRequestMoveService } from './move.service';
import { TranscriptRequestQueueService } from './queue.service';
import { TranscriptMoveGuard } from './move.guard';

/** Feature 90 FR-030 (J065): real routes and guards over a grants-only person. */
const STUDENT = randomUUID();
const REQUESTER = randomUUID();

interface Session {
  sub: string;
  school: string | null;
  proven: boolean;
  support: boolean;
}

function build(world = grantWorld()) {
  const session: Session = {
    sub: PERSON,
    school: SCHOOL,
    proven: true,
    support: false,
  };
  world.db.$queryRaw = () =>
    Promise.resolve([
      {
        factor_id: session.proven ? 'f' : null,
        elevated_at: session.proven ? new Date() : null,
        principal_epoch: session.proven ? 0 : null,
        has_verified_factor: true,
      },
    ]);
  const signedIn: CanActivate = {
    canActivate(context: ExecutionContext) {
      const req = context.switchToHttp().getRequest<Record<string, unknown>>();
      req.user = {
        sub: session.sub,
        tenant_id: TENANT,
        sessionId: 'session-1',
        ...(session.support ? { actorSub: randomUUID() } : {}),
      };
      attachSnapshot(req, {
        kind: 'request',
        subjectId: session.sub,
        tenantId: TENANT,
        principalTenantId: TENANT,
        leafSchoolId: session.school,
        userActive: true,
        tenantActive: true,
        subscriptionActive: true,
        revoked: false,
        capabilities: new Set<string>(),
        takenAt: new Date().toISOString(),
        sessionId: 'session-1',
        profile: { found: true, status: 'active', archived: false },
        mfa: { sessionProven: session.proven },
      } as never);
      return true;
    },
  };
  return { world, session, signedIn };
}

/** `idempotency_keys` with the unique key and compare-and-set the interceptor needs. */
function idempotencyTable() {
  const stored = new Map<string, Record<string, unknown>>();
  type Where = { key: string; response?: { equals: unknown } };
  const held = ({ key, response }: Where) => {
    const row = stored.get(key);
    const same =
      !response ||
      JSON.stringify(row?.response) === JSON.stringify(response.equals);
    return row && same ? row : null;
  };
  const write = (where: Where, data: Record<string, unknown>) => {
    const row = held(where);
    if (row) Object.assign(row, data);
    return Promise.resolve({ count: row ? 1 : 0 });
  };
  return {
    create: ({ data }: { data: Record<string, unknown> & { key: string } }) => {
      if (stored.has(data.key))
        return Promise.reject(
          Object.assign(new Error('unique'), { code: 'P2002' }),
        );
      stored.set(data.key, data);
      return Promise.resolve(data);
    },
    findFirst: ({ where }: { where: Where }) => Promise.resolve(held(where)),
    update: (a: { where: Where; data: Record<string, unknown> }) =>
      write(a.where, a.data),
    updateMany: (a: { where: Where; data: Record<string, unknown> }) =>
      write(a.where, a.data),
    deleteMany: ({ where }: { where: Where }) => {
      const found = held(where);
      if (found) stored.delete(where.key);
      return Promise.resolve({ count: found ? 1 : 0 });
    },
  };
}

describe('FR-030 transcript request steps', () => {
  let app: INestApplication;
  let t: ReturnType<typeof build>;
  let requestId: string;
  const audit = { logAwait: jest.fn() };
  const rows = (name: string) => t.world.rows(name);

  beforeEach(async () => {
    t = build();
    requestId = randomUUID();
    rows('students').push({
      id: STUDENT,
      tenant_id: TENANT,
      profile_id: REQUESTER,
      first_name: 'Test',
      last_name: 'Learner',
    });
    rows('transcript_requests').push({
      id: requestId,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      student_id: STUDENT,
      requested_by: REQUESTER,
      status: 'pending',
      request_type: 'official',
      purpose: 'transfer',
      created_at: new Date('2026-12-01T00:00:00Z'),
    });
    t.world.named('transcript.request.read');
    t.world.named('transcript.prepare');
    const module = await Test.createTestingModule({
      controllers: [
        TranscriptRequestQueueController,
        TranscriptRequestMoveController,
        OwnTranscriptRequestsController,
      ],
      providers: [
        TranscriptRequestQueueService,
        TranscriptRequestMoveService,
        TranscriptMoveGuard,
        { provide: PrismaService, useValue: t.world.db },
        { provide: AuditService, useValue: audit },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(t.signedIn)
      .compile();
    app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    Object.assign(t.world.db, { idempotency_keys: idempotencyTable() });
    app.useGlobalInterceptors(
      new IdempotencyInterceptor(
        t.world.db as unknown as PrismaService,
        new Reflector(),
      ),
    );
    await app.init();
  });
  afterEach(() => app.close());

  const queue = () =>
    request(app.getHttpServer()).get('/grades/transcript-request-queue');
  const move = (
    from = 'pending',
    to = 'processing',
    intent: string = randomUUID(),
  ) =>
    request(app.getHttpServer())
      .post(`/grades/transcript-request-queue/${requestId}/moves`)
      .set('Idempotency-Key', intent)
      .send({ intent_id: intent, from_status: from, to_status: to });
  const status = () => rows('transcript_requests')[0].status;

  it('lets a grant holder read and move along the steps, once each', async () => {
    const page = await queue().expect(200);
    expect(page.body.items[0]).toMatchObject({
      student_name: 'Test Learner',
      status: 'pending',
    });
    const intent = randomUUID();
    await move('pending', 'processing', intent).expect(201);
    await move('pending', 'processing', intent).expect(201);
    expect(rows('transcript_request_moves')).toHaveLength(1);
    await move('pending', 'rejected', intent).expect(409);
    await move('processing', 'ready').expect(201);
    await move('ready', 'delivered').expect(201);
    expect(status()).toBe('delivered');
  });

  it('shows the requester their own request and nobody else theirs', async () => {
    const mine = () =>
      request(app.getHttpServer()).get('/grades/my-transcript-requests');
    t.session.sub = REQUESTER;
    await mine()
      .expect(200)
      .expect(({ body }) => expect(body.items).toHaveLength(1));
    t.session.sub = randomUUID();
    await mine()
      .expect(200)
      .expect(({ body }) => expect(body.items).toHaveLength(0));
  });

  it.each(['delivered', 'rejected', 'issued', 'cancelled'])(
    'does not reopen a %s request',
    async (finished) => {
      rows('transcript_requests')[0].status = finished;
      await move('ready', 'delivered').expect(409);
      await move('pending', 'processing').expect(409);
      expect(status()).toBe(finished);
    },
  );

  it('refuses a step outside the closed list and a stale reviewed status', async () => {
    await move('pending', 'delivered').expect(409);
    await move('processing', 'ready').expect(409);
    expect(status()).toBe('pending');
  });

  it.each<[string, () => void]>([
    ['no grant', () => (t.session.sub = randomUUID())],
    ['another school', () => (t.session.school = SIBLING)],
    ['a support session', () => (t.session.support = true)],
    ['a missing second factor', () => (t.session.proven = false)],
    [
      'a role label without the grant',
      () => {
        rows('access_grants').splice(1);
      },
    ],
    [
      'the requester as the mover',
      () => (rows('transcript_requests')[0].requested_by = PERSON),
    ],
    [
      'the learner as the mover',
      () => (rows('students')[0].profile_id = PERSON),
    ],
  ])('refuses %s with no row written', async (_name, arrange) => {
    arrange();
    await move().expect((res) => expect([403, 404]).toContain(res.status));
    expect(status()).toBe('pending');
    expect(rows('transcript_request_moves')).toHaveLength(0);
  });

  it('answers another tenant as not found', async () => {
    rows('transcript_requests')[0].tenant_id = randomUUID();
    await move().expect(404);
  });

  it('reads the grant again after the lock, in the writing transaction', async () => {
    const lock = t.world.db.$queryRaw as () => Promise<unknown>;
    // The grant ends while the request waits for the row lock.
    t.world.db.$queryRaw = (query: { sql?: string }) => {
      if (query?.sql?.includes('FOR UPDATE')) rows('access_grants').splice(1);
      return lock();
    };
    await move().expect(403);
    expect(status()).toBe('pending');
  });

  it('refuses a stored answer to a holder whose grant ended', async () => {
    const intent = randomUUID();
    await move('pending', 'processing', intent).expect(201);
    rows('access_grants').splice(1);
    await move('pending', 'processing', intent).expect(403);
  });

  it('frees the key after a refusal that wrote nothing', async () => {
    const intent = randomUUID();
    rows('transcript_requests')[0].requested_by = PERSON;
    await move('pending', 'processing', intent).expect(403);
    rows('transcript_requests')[0].requested_by = REQUESTER;
    await move('pending', 'processing', intent).expect(201);
    expect(status()).toBe('processing');
  });

  it('reads no stored answer for a request that left the school', async () => {
    const intent = randomUUID();
    await move('pending', 'processing', intent).expect(201);
    rows('transcript_requests')[0].organization_id = SIBLING;
    await move('pending', 'processing', intent).expect(403);
  });

  it('refuses a proof that ran out during the wait and leaves the key free', async () => {
    const intent = randomUUID();
    const lock = t.world.db.$queryRaw as (q?: unknown) => Promise<unknown>;
    t.world.db.$queryRaw = (query: { sql?: string }) => {
      if (query?.sql?.includes('FOR UPDATE')) t.session.proven = false;
      return lock(query);
    };
    await move('pending', 'processing', intent).expect(403);
    t.session.proven = true;
    t.world.db.$queryRaw = lock;
    await move('pending', 'processing', intent).expect(201);
  });
});
