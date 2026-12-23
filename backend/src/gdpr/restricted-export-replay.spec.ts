import { Global, INestApplication, Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';
import { GdprController } from './gdpr.controller';
import { GdprMeController } from './gdpr-me.controller';
import { GdprDataService } from './gdpr-data.service';
import { GdprService } from './gdpr.service';

jest.mock('./gdpr-subject-organization.guard', () => ({
  assertGdprSubjectOrganizationAuthority: jest.fn(),
}));

/**
 * features/feature-09-communication-moderation.md, "FR-006 every reader of a
 * restricted message 2026-12-23": a data export answered again from the stored
 * idempotent response gives no preview of a message restricted since.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const READER = '33333333-3333-4333-8333-333333333333';
const ADMIN = '44444444-4444-4444-8444-444444444444';
const CONV = '55555555-5555-4555-8555-555555555555';
const MESSAGE = '77777777-7777-4777-8777-777777777777';

const SECRET = 'short secret';
const PLAIN = 'see you on Monday';

type Row = Record<string, unknown>;

const notification = (n: number, body: string, metadata: Row): Row => ({
  id: `bbbbbbbb-0000-4000-8000-00000000000${n}`,
  tenant_id: TENANT,
  recipient_id: READER,
  subject: 'New message from Sender',
  body,
  channel: 'in_app',
  status: 'sent',
  metadata,
  created_at: new Date(Date.UTC(2026, 10, 10, 10, 0, n)),
  deleted_at: null,
});

function buildPrisma() {
  const keys = new Map<string, Row>();
  const restrictions: Row[] = [];
  const steps: Row[] = [];
  const notifications: Row[] = [
    notification(1, SECRET, {
      type: 'message',
      conversationId: CONV,
      messageId: MESSAGE,
    }),
    notification(2, PLAIN, { type: 'fee' }),
  ];
  const none = () => jest.fn().mockResolvedValue([]);
  return {
    restrictions,
    steps,
    notificationRows: notifications,
    notifications: {
      findMany: jest.fn(
        async ({
          where,
          cursor,
        }: {
          where: { tenant_id: string; id?: { in: string[] } };
          cursor?: unknown;
        }) =>
          cursor
            ? []
            : notifications.filter(
                (n) =>
                  n.tenant_id === where.tenant_id &&
                  (!where.id || where.id.in.includes(n.id as string)),
              ),
      ),
    },
    comm_moderation_restrictions: {
      findMany: jest.fn(async () => restrictions),
    },
    comm_moderation_steps: { findMany: jest.fn(async () => steps) },
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ full_name: 'Reader' }),
      findFirst: jest.fn().mockResolvedValue({ id: READER }),
    },
    students: { findMany: none() },
    student_enrollments: { findMany: none() },
    grades: { findMany: none() },
    attendance_entries: { findMany: none() },
    student_medical_records: { findMany: none() },
    tenant_settings: { findMany: none() },
    parental_consents: { findMany: none() },
    security_audit_events: {
      findMany: none(),
      create: jest.fn().mockResolvedValue({}),
    },
    clinic_visits: { count: jest.fn().mockResolvedValue(0) },
    idempotency_keys: {
      create: jest.fn(async ({ data }: { data: Row }) => {
        if (keys.has(data.key as string)) {
          throw Object.assign(new Error('duplicate'), { code: 'P2002' });
        }
        keys.set(data.key as string, structuredClone(data));
        return data;
      }),
      findFirst: jest.fn(async ({ where }: { where: Row }) =>
        keys.get(where.key as string),
      ),
      update: jest.fn(async ({ where, data }: { where: Row; data: Row }) => {
        const row = keys.get(where.key as string) as Row;
        Object.assign(row, JSON.parse(JSON.stringify(data)), {
          expires_at: data.expires_at,
          retain_until: data.retain_until,
        });
        return row;
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
  };
}

@Global()
@Module({
  providers: [{ provide: APP_INTERCEPTOR, useClass: ResponseInterceptor }],
})
class EnvelopeModule {}

let prisma: ReturnType<typeof buildPrisma>;
let app: INestApplication<App>;
let viewer: string;

beforeEach(async () => {
  prisma = buildPrisma();
  const data = new GdprDataService(prisma as never, {} as never);
  // Same order as AppModule: idempotency is registered by the root module and
  // the envelope by an imported one, so what is cached is the envelope.
  const moduleRef = await Test.createTestingModule({
    imports: [EnvelopeModule],
    controllers: [GdprMeController, GdprController],
    providers: [
      { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
      { provide: PrismaService, useValue: prisma },
      {
        provide: GdprService,
        useValue: {
          requestDataExport: data.requestDataExport.bind(data),
        },
      },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  app = moduleRef.createNestApplication();
  app.use((req: { user?: unknown }, _res: unknown, next: () => void): void => {
    req.user = { sub: viewer, tenant_id: TENANT };
    next();
  });
  await app.init();
});

afterEach(async () => {
  await app.close();
});

function restrict(): void {
  prisma.restrictions.push({
    scope: 'message',
    message_id: MESSAGE,
    conversation_id: CONV,
    report_id: 'report-1',
    step_id: 'step-1',
  });
  prisma.steps.push({
    id: 'step-1',
    report_id: 'report-1',
    seq: 1,
    kind: 'RESTRICTION',
  });
}

const routes = [
  {
    name: 'the self data export',
    path: '/gdpr/me/data-export',
    body: {},
    as: READER,
  },
  {
    name: 'the staff data export',
    path: '/gdpr/data-export',
    body: { userId: READER },
    as: ADMIN,
  },
];

describe.each(routes)('replayed $name', ({ path, body, as }) => {
  beforeEach(() => {
    viewer = as;
  });

  const post = () =>
    request(app.getHttpServer())
      .post(path)
      .set('Idempotency-Key', 'export-1')
      .send(body);

  async function first() {
    const res = await post();
    expect(res.status).toBe(201);
    expect(res.body.data.notifications.map((n: Row) => n.body)).toEqual([
      SECRET,
      PLAIN,
    ]);
    return res;
  }

  const bodies = (res: { body: { data: { notifications: Row[] } } }) =>
    res.body.data.notifications.map((n) => n.body);

  it('gives no preview of a message restricted since, and exports once', async () => {
    const original = await first();
    restrict();

    const again = await post();

    expect(again.status).toBe(201);
    expect(bodies(again)).toEqual(['', PLAIN]);
    expect(JSON.stringify(again.body)).not.toContain(SECRET);
    // Only that body differs, and the export did not run again.
    const [withheld, kept] = original.body.data.notifications as Row[];
    expect(again.body).toEqual({
      ...original.body,
      data: {
        ...original.body.data,
        notifications: [{ ...withheld, body: '' }, kept],
      },
    });
    expect(prisma.security_audit_events.create).toHaveBeenCalledTimes(1);
  });

  it('is exactly the first answer while unrestricted, and after a lift', async () => {
    const original = await first();
    expect((await post()).body).toEqual(original.body);

    restrict();
    await post();
    prisma.steps.push({
      id: 'restored',
      report_id: 'report-1',
      seq: 2,
      kind: 'RESTORATION',
    });

    expect((await post()).body).toEqual(original.body);
  });

  it('is empty for a notification that can no longer be found', async () => {
    await first();
    prisma.notificationRows.splice(0, 1);

    expect(bodies(await post())).toEqual(['', PLAIN]);
  });

  it('answers an error, never the stored preview, when the lookup fails', async () => {
    await first();
    prisma.comm_moderation_restrictions.findMany.mockRejectedValue(
      new Error('lookup down'),
    );

    const again = await post();

    expect(again.status).toBe(500);
    expect(JSON.stringify(again.body)).not.toContain(SECRET);
    expect(prisma.security_audit_events.create).toHaveBeenCalledTimes(1);
  });
});
