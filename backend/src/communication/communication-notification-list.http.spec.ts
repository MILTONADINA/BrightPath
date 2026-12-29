// Feature 53 FR-006 / US-53.2: GET /communication/notifications answers only its
// own DTO. The wire body is read through the real ResponseInterceptor,
// controller, service, notification query and role guard; only Prisma and the
// session (SupabaseGuard, which would call the identity provider) are replaced.
import 'reflect-metadata';
import {
  Logger,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requestSnapshotReads } from '../auth/request-snapshot-prisma.spec-helper';
import { matches, type Row } from '../common/testing/in-memory-where';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';
import { NotificationRecordsService } from '../notifications/notification-records.service';
import { NotificationService } from '../notifications/notification.service';
import { PrincipalService } from '../principal/principal.service';
import { PrismaService } from '../prisma/prisma.service';
import { AnnouncementsService } from './announcements.service';
import { CommunicationBroadcastDispatchService } from './communication-broadcast-dispatch.service';
import { CommunicationBroadcastsController } from './communication-broadcasts.controller';
import { CommunicationService } from './communication.service';
import { MessagesService } from './messages.service';
import { COMM_CAPABILITY_GRANTS } from './outbox/comm-capability-grants';

const TENANT = 'aaaaaaaa-0000-4000-8000-000000000001';
const USER = 'bbbbbbbb-0000-4000-8000-000000000002';

const ROWS = [
  {
    id: 'cccccccc-0000-4000-8000-000000000003',
    tenant_id: TENANT,
    recipient_id: USER,
    subject: 'Fees due',
    body: 'Term 2 invoice',
    type: 'payment',
    channel: 'in_app',
    metadata: { internal_note: 'META-CANARY', original_channels: ['sms'] },
    status: 'read',
    created_at: new Date('2026-08-01T10:00:00.000Z'),
  },
  {
    id: 'dddddddd-0000-4000-8000-000000000004',
    tenant_id: TENANT,
    recipient_id: USER,
    subject: null,
    body: 'Register is open',
    type: null,
    channel: 'push',
    metadata: null,
    status: 'pending',
    created_at: new Date('2026-07-30T08:00:00.000Z'),
  },
];

interface Wire {
  success: boolean;
  data: {
    data: Record<string, unknown>[];
    meta: Record<string, unknown>;
  };
}

interface Schema {
  $ref?: string;
  items?: Schema;
  allOf?: Schema[];
  properties?: Record<string, Schema>;
}

// The stored role rows the real RolesGuard reads, filtered by the WHERE it sends.
const TEACHER_ROW = {
  user_id: USER,
  role: 'teacher',
  tenant_id: TENANT,
  organization_id: null,
};

describe('GET /communication/notifications response', () => {
  let storedRoles: Row[];
  const snapshot = requestSnapshotReads({ tenantId: TENANT });
  const prisma = {
    ...snapshot,
    user_roles: {
      findMany: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(storedRoles.filter((row) => matches(row, where))),
      ),
    },
    notifications: { findMany: jest.fn(), count: jest.fn() },
  };
  let app: INestApplication;
  let warn: jest.SpyInstance;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [CommunicationBroadcastsController],
      providers: [
        CommunicationService,
        { provide: PrismaService, useValue: prisma },
        {
          provide: NotificationService,
          useFactory: (db: PrismaService) => new NotificationRecordsService(db),
          inject: [PrismaService],
        },
        { provide: MessagesService, useValue: {} },
        { provide: AnnouncementsService, useValue: {} },
        { provide: CommunicationBroadcastDispatchService, useValue: {} },
        { provide: PrincipalService, useValue: {} },
        // Built with the controller for POST broadcasts; this GET never asks it.
        { provide: COMM_CAPABILITY_GRANTS, useValue: {} },
        { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest<{ user: object }>().user = {
            sub: USER,
            tenant_id: TENANT,
          };
          return true;
        },
      })
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    storedRoles = [TEACHER_ROW];
    prisma.notifications.findMany.mockReset().mockResolvedValue(ROWS);
    prisma.notifications.count.mockReset().mockResolvedValue(ROWS.length);
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    warn.mockRestore();
  });

  async function read(): Promise<{ wire: Wire; text: string }> {
    const response = await request(app.getHttpServer() as Server)
      .get('/communication/notifications')
      .expect(200);
    return { wire: response.body as Wire, text: response.text };
  }

  it('refuses a caller with no role row, before any notification is read', async () => {
    storedRoles = [];
    await request(app.getHttpServer() as Server)
      .get('/communication/notifications')
      .expect(403);
    expect(prisma.notifications.findMany).not.toHaveBeenCalled();
    expect(prisma.notifications.count).not.toHaveBeenCalled();
  });

  it('carries no tenant id, no user id and no free-form metadata', async () => {
    const { text } = await read();
    expect(text).not.toContain(TENANT);
    expect(text).not.toContain(USER);
    expect(text).not.toContain('META-CANARY');
  });

  it('answers exactly the fields of a notification list row and its page', async () => {
    const { wire } = await read();
    // The handler builds the DTO itself, so the interceptor has nothing to strip.
    expect(
      warn.mock.calls.filter((call) =>
        String(call[0]).startsWith('response_contract_extra_fields'),
      ),
    ).toEqual([]);
    expect(wire.data).toEqual({
      data: [
        {
          id: ROWS[0].id,
          title: 'Fees due',
          message: 'Term 2 invoice',
          type: 'payment',
          read: true,
          createdAt: '2026-08-01T10:00:00.000Z',
        },
        {
          id: ROWS[1].id,
          title: '',
          message: 'Register is open',
          type: 'info',
          read: false,
          createdAt: '2026-07-30T08:00:00.000Z',
        },
      ],
      meta: { total: 2, limit: 50, hasMore: false, nextCursor: null },
    });
  });

  it('publishes a typed page schema for the 200 answer', () => {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().build(),
    );
    const schemas = (document.components?.schemas ?? {}) as Record<
      string,
      Schema
    >;
    const resolve = (schema: Schema | undefined): Schema => {
      const ref = schema?.$ref ?? schema?.allOf?.[0]?.$ref;
      return ref ? schemas[ref.split('/').pop() as string] : (schema ?? {});
    };
    const ok = document.paths['/communication/notifications'].get?.responses[
      '200'
    ] as { content?: Record<string, { schema: Schema }> };
    const page = resolve(ok.content?.['application/json'].schema);
    expect(Object.keys(page.properties ?? {})).toEqual(['data', 'meta']);
    expect(
      Object.keys(resolve(page.properties?.data.items).properties ?? {}),
    ).toEqual(['id', 'title', 'message', 'type', 'read', 'createdAt']);
    expect(
      Object.keys(resolve(page.properties?.meta).properties ?? {}),
    ).toEqual(['total', 'limit', 'hasMore', 'nextCursor']);
  });

  // The query is owned by the notifications module; this pins the two
  // predicates this route hands to it.
  it('reads only the caller, in the caller tenant', async () => {
    await read();
    const where = {
      recipient_id: USER,
      tenant_id: TENANT,
      deleted_at: null,
    };
    expect(prisma.notifications.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where }),
    );
    expect(prisma.notifications.count).toHaveBeenCalledWith({ where });
  });
});
