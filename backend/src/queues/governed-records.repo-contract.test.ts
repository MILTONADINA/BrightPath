import { randomUUID } from 'node:crypto';
import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { WEB_CEREMONIES_RUNTIME } from '../auth/web-ceremonies/web-ceremonies.runtime';
import { rosterFixture } from '../auth/role-grants/authority-source.spec-helper';
import { verifyOperatorRoster } from '../auth/role-grants/authority-operator-roster.helper';
import { OPERATOR_ROSTER_SOURCE } from '../auth/role-grants/authority-source.ports';
import { PrismaOperatorRosterMark } from '../auth/role-grants/operator-roster-mark.store';
import { PrismaService } from '../prisma/prisma.service';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { startSchoolRecordDb } from '../departments/school-records/school-record-pglite.spec-helper';
import {
  uuid,
  W,
} from '../departments/school-records/school-record-world.spec-helper';
import { GovernedRecordsModule } from './governed-records.module';

jest.setTimeout(300000);
jest.mock('../auth/bff-request-intake.guard', () => ({
  ...jest.requireActual<object>('../auth/bff-request-intake.guard'),
  hasValidatedBffPrincipal: () => true,
}));
let app: INestApplication;
let db: Awaited<ReturnType<typeof startSchoolRecordDb>>;
let who = '',
  school: string | null = null,
  tenant: string | null = null;
let support = false,
  endGrantAfterRead = false,
  elevated = true,
  expireAfterRead = false;
const operators = [uuid(301), uuid(302)];
const teachers = [uuid(303), uuid(304)];
const file = uuid(305);
const context = {
  policy: { sessionHandle: () => 'test' },
  crypto: { digestHandle: () => 'test' },
  store: {
    load: () =>
      Promise.resolve({
        binding: {
          userId: who,
          tenantId: tenant,
          sessionId: uuid(310),
          generation: 1,
        },
      }),
  },
};
const runtime = {
  context,
  purposeElevation: {
    isElevated: async () => {
      const result = elevated;
      if (expireAfterRead) elevated = false;
      if (endGrantAfterRead) jest.setSystemTime(Date.now() + 1200000);
      return result;
    },
  },
};

beforeAll(async () => {
  db = await startSchoolRecordDb();
  expect(db.failures.filter((f) => f.file.includes('nb_platform_ops'))).toEqual(
    [],
  );
  const p = db.prisma;
  await p.$executeRaw`SET session_replication_role = replica`;
  await p.tenants.create({
    data: {
      id: W.tenant,
      name: 'School',
      type: 'school',
      slug: 'test-holds',
      country_code: 'KE',
    },
  });
  await p.organizations.create({
    data: {
      id: W.schoolA,
      tenant_id: W.tenant,
      name: 'School',
      type: 'school',
    },
  });
  await p.schools.create({
    data: { tenant_id: W.tenant, organization_id: W.schoolA, name: 'School' },
  });
  let n = 0;
  for (const id of [...operators, ...teachers]) {
    const platform = operators.includes(id);
    const tenant_id = platform ? null : W.tenant;
    await p.profiles.create({ data: { id, tenant_id, status: 'active' } });
    for (const role of platform
      ? (['platform_operator'] as const)
      : (['teacher', null] as const)) {
      await p.access_grants.create({
        data: {
          tenant_id,
          organization_id: platform ? null : W.schoolA,
          scope_kind: platform ? 'PLATFORM' : 'SCHOOL',
          principal_id: id,
          role,
          delegable: false,
          operations: role ? ['test'] : ['file.evidence_hold.manage'],
          effective_from: new Date(0),
          effective_to: new Date(Date.now() + 600000),
          status: 'ACTIVE',
          granted_by: W.otherUser,
          intent_id: randomUUID(),
          request_digest: 'test',
          grant_key: `test-${n++}`,
        },
      });
    }
  }
  await p.file_objects.create({
    data: {
      id: file,
      tenant_id: W.tenant,
      organization_id: W.schoolA,
      created_by: teachers[0],
      state: 'USABLE',
      policy_version: 'test-policy',
      purpose: 'evidence',
      server_path: 'test/file',
      checksum: 'a'.repeat(64),
      content_type: 'text/plain',
      bytes: 1n,
    },
  });
  await p.job_queue.create({
    data: { queue: 'report', name: 'reports', payload: {} },
  });
  await p.$executeRaw`SET session_replication_role = origin`;
  const issuedAt = new Date(Date.now() - 60000),
    expiresAt = new Date(Date.now() + 3600000);
  const roster = rosterFixture({
    issuedAt,
    expiresAt,
    rawEntries: operators.map((person_id) => ({
      person_id,
      capabilities: [
        'ops.webhook_retention.manage',
        'ops.job_retention.manage',
      ],
      effective_from: issuedAt.toISOString(),
      expires_at: expiresAt.toISOString(),
      revoked: false,
    })),
  });
  const verified = verifyOperatorRoster(roster.current(), new Date());
  if (!verified) throw new Error('invalid roster');
  await new PrismaOperatorRosterMark(p).raise(verified, p);
  class Sessions {}
  const mod = await Test.createTestingModule({
    imports: [
      {
        module: Sessions,
        global: true,
        providers: [{ provide: WEB_CEREMONIES_RUNTIME, useValue: runtime }],
        exports: [WEB_CEREMONIES_RUNTIME],
      },
      GovernedRecordsModule,
    ],
  })
    .overrideProvider(PrismaService)
    .useValue(p)
    .overrideProvider(OPERATOR_ROSTER_SOURCE)
    .useValue(roster)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate(ctx: ExecutionContext) {
        const req = ctx.switchToHttp().getRequest();
        req.user = {
          sub: who,
          userId: who,
          tenant_id: tenant,
          ...(support
            ? { actorSub: uuid(350), impersonationSessionId: uuid(351) }
            : {}),
        };
        const snapshot = {
          kind: 'request',
          subjectId: who,
          tenantId: tenant,
          leafSchoolId: school,
          mfa: { sessionProven: elevated },
          userActive: true,
          tenantActive: true,
          subscriptionActive: true,
          assurance: 'aal2' as const,
          revoked: false,
          capabilities: new Set<string>(),
          takenAt: new Date().toISOString(),
        };
        attachSnapshot(req, snapshot);
        return true;
      },
    })
    .compile();
  app = mod.createNestApplication();
  // A rejected INSERT drops the PGlite socket (school-record-pglite.server.mjs).
  // Let PostgreSQL decide the same unique collision via ON CONFLICT instead.
  const reservations = p.$extends({
    query: {
      idempotency_keys: {
        async create({ args }) {
          const result = await p.idempotency_keys.createMany({
            data: args.data,
            skipDuplicates: true,
          });
          if (!result.count)
            throw Object.assign(new Error('Duplicate reservation'), {
              code: 'P2002',
            });
          return p.idempotency_keys.findUniqueOrThrow({
            where: { key: args.data.key },
          });
        },
      },
    },
  });
  const interceptor = await Test.createTestingModule({
    providers: [
      IdempotencyInterceptor,
      { provide: PrismaService, useValue: reservations },
    ],
  }).compile();
  app.useGlobalInterceptors(interceptor.get(IdempotencyInterceptor));
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );
  await app.init();
});
afterAll(async () => {
  await app?.close();
  await db?.stop();
});

it.each(['evidence-holds', 'webhook-retention', 'job-retention'])(
  'AC1 AC2 AC-D %s from empty through real guards',
  async (family) => {
    const local = family === 'evidence-holds';
    school = local ? W.schoolA : null;
    tenant = local ? W.tenant : null;
    const [first, second] = local ? teachers : operators;
    const path = `/governed/${family}`;
    const api = request(app.getHttpServer());
    const read = () => api.get(path);
    const write = (act: string, body: object, intent = randomUUID()) =>
      api
        .post(`${path}/${act}`)
        .set('Idempotency-Key', intent)
        .send({ ...body, intent_id: intent });
    const body = local
      ? {
          targetId: file,
          expiresAt: new Date(Date.now() + 86400000).toISOString(),
          purpose: 'review',
        }
      : family === 'job-retention'
        ? {
            queue: 'report',
            completedRetentionDays: 5,
            terminalRetentionDays: 8,
            reason: 'review',
          }
        : {
            outboxRetentionDays: 5,
            historyRetentionDays: 8,
            decisionRef: 'review',
          };
    who = uuid(333);
    await read().expect(403);
    who = first;
    support = true;
    await read().expect(403);
    support = false;
    if (local) {
      school = W.schoolB;
      await read().expect(403);
      school = W.schoolA;
      tenant = W.otherTenant;
      await read().expect(403);
      tenant = W.tenant;
    }
    elevated = false;
    await read().expect(403);
    elevated = true;
    expect((await read().expect(200)).body.data).toEqual([]);
    const intent = randomUUID();
    jest.useFakeTimers({
      doNotFake: [
        'nextTick',
        'setImmediate',
        'clearImmediate',
        'setTimeout',
        'clearTimeout',
        'setInterval',
        'clearInterval',
        'performance',
        'hrtime',
        'queueMicrotask',
      ],
    });
    try {
      endGrantAfterRead = true;
      await write('draft', body, intent).expect(403);
    } finally {
      endGrantAfterRead = false;
      jest.useRealTimers();
    }
    expireAfterRead = true;
    await write('draft', body, intent).expect(403);
    expireAfterRead = false;
    elevated = true;
    expect((await read().expect(200)).body.data).toEqual([]);
    const draft = (await write('draft', body, intent).expect(201)).body;
    elevated = false;
    await write('draft', body, intent).expect(403);
    elevated = true;
    expect((await write('draft', body, intent).expect(201)).body).toEqual(
      draft,
    );
    await write('withdraw', { draftId: draft.id }).expect(201);
    const stale = (await write('draft', body).expect(201)).body;
    const latest = (await write('draft', body).expect(201)).body;
    await write('publish', { draftId: latest.id }).expect(403);
    who = second;
    await write('publish', { draftId: stale.id }).expect(403);
    await write('publish', { draftId: latest.id }).expect(201);
    const projection = local
      ? await db.prisma.evidence_holds.findFirst({
          where: {
            tenant_id: W.tenant,
            organization_id: W.schoolA,
            target_id: file,
            id: latest.id,
          },
        })
      : family === 'job-retention'
        ? await db.prisma.job_retention_policies.findFirst({
            where: { queue: 'report', terminal_retention_days: 8 },
          })
        : await db.prisma.webhook_retention_policies.findFirst({
            where: { outbox_retention_days: 5, history_retention_days: 8 },
          });
    expect(projection).not.toBeNull();
    expect(
      (await read().expect(200)).body.data.map(
        (row: { state: string }) => row.state,
      ),
    ).toEqual(['PUBLISHED', 'SUPERSEDED', 'WITHDRAWN']);
  },
);
