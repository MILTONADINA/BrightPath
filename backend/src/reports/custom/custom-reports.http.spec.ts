/** Feature 52 FR-022 (J067/J068): real routes and guards, grants-only person. */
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
import { Reflector } from '@nestjs/core';
import { IdempotencyInterceptor } from '../../common/interceptors/idempotency.interceptor';
import { PrismaService } from '../../prisma/prisma.service';
import { CustomReportReadController } from './read.controller';
import { CustomReportReadService } from './read.service';
import { CustomReportReaderGuard } from './reader.guard';
import { CustomReportWriteController } from './write.controller';
import { CustomReportWriteService } from './write.service';

const STUDENT = randomUUID();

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

describe('FR-022 school custom reports', () => {
  let app: INestApplication;
  let t: ReturnType<typeof build>;
  const audit = { logAwait: jest.fn() };
  const rows = (name: string) => t.world.rows(name);

  beforeEach(async () => {
    jest.clearAllMocks();
    t = build();
    rows('students').push({
      id: STUDENT,
      tenant_id: TENANT,
      first_name: 'Test',
      last_name: 'Learner',
    });
    rows('transcript_requests').push(
      ...[SCHOOL, SIBLING].map((organization_id) => ({
        id: randomUUID(),
        tenant_id: TENANT,
        organization_id,
        student_id: STUDENT,
        status: 'pending',
        purpose: 'transfer',
        processed_at: new Date('2026-12-02T00:00:00Z'),
      })),
    );
    rows('custom_report_definitions');
    t.world.named('transcript.request.read');
    const module = await Test.createTestingModule({
      controllers: [CustomReportReadController, CustomReportWriteController],
      providers: [
        CustomReportReadService,
        CustomReportWriteService,
        CustomReportReaderGuard,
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

  const base = '/school-custom-reports';
  const body = (intent: string, extra: object = {}) => ({
    intent_id: intent,
    name: 'Open requests',
    dataset: 'transcript_requests',
    fields: ['transcript_requests.learner', 'transcript_requests.purpose'],
    ...extra,
  });
  const save = (intent: string = randomUUID(), extra: object = {}) =>
    request(app.getHttpServer())
      .post(base)
      .set('Idempotency-Key', intent)
      .send(body(intent, extra));
  const run = (id: string) =>
    request(app.getHttpServer()).post(`${base}/${id}/runs`).send({});
  const saved = () => rows('custom_report_definitions');
  const id = () => saved()[0].id as string;

  it('offers only granted fields, saves, lists and runs for this school', async () => {
    const fields = await request(app.getHttpServer())
      .get(`${base}/fields`)
      .expect(200);
    const keys = (fields.body.items as { key: string }[]).map((f) => f.key);
    expect(keys).toContain('transcript_requests.learner');
    expect(keys).not.toContain('transcript_requests.processed_on');
    expect(keys).not.toContain('departments.name');
    const intent = randomUUID();
    await save(intent).expect(201);
    await save(intent).expect(201);
    expect(saved()).toHaveLength(1);
    await save(intent, { name: 'Other' }).expect(409);
    const list = await request(app.getHttpServer()).get(base).expect(200);
    expect(list.body.items).toHaveLength(1);
    const result = await run(id()).expect(201);
    expect(result.body.columns).toEqual(['Learner', 'Purpose']);
    expect(result.body.rows).toHaveLength(1);
    expect(result.body.rows[0].values).toEqual(['Test Learner', 'transfer']);
    expect(audit.logAwait.mock.calls.map(([e]) => e.action)).toEqual([
      'CREATE',
      'READ',
    ]);
  });

  it.each([
    [
      'a field the reader holds no grant for',
      'transcript_requests.processed_on',
    ],
    ['a field of another dataset', 'departments.name'],
    ['a free expression', 'transcript_requests.purpose; DROP TABLE x'],
  ])('refuses %s with no row', async (_name, key) => {
    await save(randomUUID(), { fields: [key] }).expect((res) =>
      expect([400, 403]).toContain(res.status),
    );
    expect(saved()).toHaveLength(0);
  });

  it.each<[string, () => void]>([
    ['no grant', () => (t.session.sub = randomUUID())],
    ['another school', () => (t.session.school = SIBLING)],
    ['a support session', () => (t.session.support = true)],
    ['a missing second factor', () => (t.session.proven = false)],
    ['a role label without the grant', () => rows('access_grants').splice(0)],
  ])('refuses %s with no row', async (_name, arrange) => {
    arrange();
    await save().expect(403);
    expect(saved()).toHaveLength(0);
  });

  it('decides a run by the grants held when it runs', async () => {
    await save().expect(201);
    rows('access_grants').splice(0);
    t.world.named('department.read');
    await run(id()).expect(403);
  });

  it('keeps a report to its author and school', async () => {
    await save().expect(201);
    saved()[0].author_id = randomUUID();
    await run(id()).expect(403);
    saved()[0].author_id = PERSON;
    saved()[0].tenant_id = randomUUID();
    await run(id()).expect(403);
  });

  it('reads the grant again after the lock, in the writing transaction', async () => {
    const lock = t.world.db.$queryRaw as () => Promise<unknown>;
    t.world.db.$queryRaw = (query: { sql?: string }) => {
      if (query?.sql?.includes('pg_advisory')) rows('access_grants').splice(0);
      return lock();
    };
    await save().expect(403);
    expect(saved()).toHaveLength(0);
  });

  it('refuses a stored answer for a report that left the school', async () => {
    const intent = randomUUID();
    await save(intent).expect(201);
    saved()[0].organization_id = SIBLING;
    await save(intent).expect(403);
  });

  it('frees the key after a refusal that wrote nothing', async () => {
    const intent = randomUUID();
    const departments = {
      dataset: 'departments',
      fields: ['departments.name'],
      status_filter: 'pending',
    };
    t.world.named('department.read');
    await save(intent, departments).expect(403);
    await save(intent, departments).expect(403);
  });

  it('refuses a proof that ran out during the wait and leaves the key free', async () => {
    const intent = randomUUID();
    const lock = t.world.db.$queryRaw as (q?: unknown) => Promise<unknown>;
    t.world.db.$queryRaw = (query: { sql?: string }) => {
      if (query?.sql?.includes('pg_advisory')) t.session.proven = false;
      return lock(query);
    };
    await save(intent).expect(403);
    t.session.proven = true;
    t.world.db.$queryRaw = lock;
    await save(intent).expect(201);
  });
});
