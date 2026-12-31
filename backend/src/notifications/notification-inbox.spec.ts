import { BadRequestException, Type, ValidationPipe } from '@nestjs/common';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { lastValueFrom, of } from 'rxjs';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import {
  publishedResponseType,
  responseShapeMismatches,
} from '../common/testing/response-shape.spec-helper';
import {
  projectResponse,
  RESPONSE_DTO_KEY,
} from '../common/validation/response-projection';
import { NotificationController } from './notification.controller';
import { NotificationRecordsService } from './notification-records.service';

/**
 * features/feature-09, "Phone notification inbox" (NI-1 to NI-4). The real
 * controller and records service over a fake table that EVALUATES the where,
 * order, cursor and take it is given, so dropping a predicate changes the rows.
 */

interface Row {
  id: string;
  tenant_id: string;
  recipient_id: string;
  subject: string;
  body: string;
  type: string;
  channel: string | null;
  status: string | null;
  metadata: Record<string, unknown> | null;
  created_at: Date;
  deleted_at: Date | null;
}

type Where = Record<string, unknown>;

/** Shared with the Flutter adapter test, which decodes these exact bodies. */
const wireFixture: unknown = JSON.parse(
  readFileSync(join(__dirname, 'notification-inbox.wire.json'), 'utf8'),
);

const TENANT_A = 'aaaaaaaa-0000-4000-8000-000000000001';
const TENANT_B = 'bbbbbbbb-0000-4000-8000-000000000002';
const ME = '11111111-0000-4000-8000-000000000001';
const OTHER = '22222222-0000-4000-8000-000000000002';
const me = { sub: ME, tenant_id: TENANT_A };

const uuid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

function row(n: number, over: Partial<Row> = {}): Row {
  return {
    id: uuid(n),
    tenant_id: TENANT_A,
    recipient_id: ME,
    subject: `Subject ${n}`,
    body: `Body ${n}`,
    type: 'info',
    channel: 'in_app',
    status: 'sent',
    metadata: {},
    created_at: new Date(Date.UTC(2026, 0, 1, 0, 0, n)),
    deleted_at: null,
    ...over,
  };
}

function matches(candidate: Row, where: Where): boolean {
  return Object.entries(where).every(([key, expected]) => {
    const actual = candidate[key as keyof Row];
    if (expected !== null && typeof expected === 'object') {
      const keys = Object.keys(expected);
      if (keys.length !== 1 || keys[0] !== 'not') {
        throw new Error(`fake table: unsupported filter on ${key}`);
      }
      return actual !== (expected as { not: unknown }).not;
    }
    return actual === expected;
  });
}

type Order = Array<Record<string, 'asc' | 'desc'>>;

function compare(a: Row, b: Row, orderBy: Order): number {
  for (const clause of orderBy) {
    const [key, direction] = Object.entries(clause)[0];
    const left = a[key as keyof Row] as Date | string;
    const right = b[key as keyof Row] as Date | string;
    const l = left instanceof Date ? left.getTime() : left;
    const r = right instanceof Date ? right.getTime() : right;
    if (l === r) continue;
    const ascending = l < r ? -1 : 1;
    return direction === 'asc' ? ascending : -ascending;
  }
  return 0;
}

function fakeTable(rows: Row[]) {
  return {
    findMany: jest.fn(
      async (args: {
        where: Where;
        orderBy: Order;
        take: number;
        cursor?: { id: string };
        skip?: number;
      }) => {
        const ordered = [...rows].sort((a, b) => compare(a, b, args.orderBy));
        const start = args.cursor
          ? ordered.findIndex((r) => r.id === args.cursor?.id)
          : 0;
        if (start < 0) return [];
        const skip = args.skip ?? 0;
        return ordered
          .slice(start)
          .filter((r) => matches(r, args.where))
          .slice(skip, skip + args.take)
          .map((r) => ({ ...r }));
      },
    ),
    count: jest.fn(async (args: { where: Where }) => {
      return rows.filter((r) => matches(r, args.where)).length;
    }),
    findFirst: jest.fn(async (args: { where: Where }) => {
      return rows.find((r) => matches(r, args.where)) ?? null;
    }),
    update: jest.fn(async (args: { where: Where; data: Partial<Row> }) => {
      const found = rows.find((r) => matches(r, args.where));
      if (!found) throw new Error('fake table: record to update not found');
      Object.assign(found, args.data);
      return { ...found };
    }),
  };
}

async function inbox(rows: Row[]) {
  const table = fakeTable(rows);
  const module = await Test.createTestingModule({
    controllers: [NotificationController],
    providers: [
      NotificationRecordsService,
      {
        provide: PrismaService,
        useValue: {
          notifications: table,
          // No message is under restriction here (FR-006 withholds its preview).
          comm_moderation_restrictions: { findMany: jest.fn(async () => []) },
        },
      },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  return { table, controller: module.get(NotificationController) };
}

/** Another user, another tenant and a deleted row, beside two of the caller's. */
const scopedRows = () => [
  row(1),
  row(2),
  row(3, { recipient_id: OTHER }),
  row(4, { tenant_id: TENANT_B }),
  row(5, { deleted_at: new Date() }),
];

/** The body the interceptor would send: the handler result on its DTO. */
function served(handler: string, value: unknown) {
  const dto = publishedResponseType(NotificationController, handler);
  return JSON.parse(JSON.stringify(projectResponse(dto, value))) as unknown;
}

const ROUTES = ['getNotifications', 'getUnreadCount', 'markAsRead'] as const;

describe('phone notification inbox: typed responses (NI-1)', () => {
  const secretRows = () => [
    row(1, {
      metadata: {
        route: '/messages/abc',
        type: 'message',
        category: 'grade',
        id: 'abc-123',
        sender_id: OTHER,
        assessment_id: 'secret-assessment',
        original_channels: ['push', 7, 'email', 'x'.repeat(100)],
      },
    }),
  ];

  async function bodies() {
    const { controller } = await inbox(secretRows());
    return {
      getNotifications: await controller.getNotifications(me, {}),
      getUnreadCount: await controller.getUnreadCount(me),
      markAsRead: await controller.markAsRead(uuid(1), me),
    };
  }

  it.each(ROUTES)('%s declares its DTO and binds the projection', (handler) => {
    const dto: Type<unknown> = publishedResponseType(
      NotificationController,
      handler,
    );
    expect(
      Reflect.getMetadata(
        RESPONSE_DTO_KEY,
        NotificationController.prototype[handler],
      ),
    ).toBe(dto);
  });

  it.each(ROUTES)('%s returns no field its DTO does not name', async (name) => {
    const value = (await bodies())[name];
    expect(
      responseShapeMismatches(
        publishedResponseType(NotificationController, name),
        value,
      ),
    ).toEqual([]);
  });

  it('carries no tenant id, recipient id or stored metadata', async () => {
    const text = JSON.stringify((await bodies()).getNotifications);
    for (const leak of [TENANT_A, ME, OTHER, 'secret-assessment', 'sender']) {
      expect(text).not.toContain(leak);
    }
  });

  it('keeps only the four route fields and the text channels', async () => {
    const list = (await bodies()).getNotifications;
    expect(served('getNotifications', list)).toMatchObject({
      data: [
        {
          data: {
            route: '/messages/abc',
            type: 'message',
            category: 'grade',
            id: 'abc-123',
          },
          channels: ['push', 'email'],
          read: false,
        },
      ],
    });
  });

  it.each([
    ['absolute URL', { route: 'https://evil.example' }],
    ['protocol-relative', { route: '//evil.example' }],
    ['path traversal', { route: '/messages/../admin' }],
    ['query string', { route: '/home?next=https://evil.example' }],
    ['id with a slash', { id: 'a/b' }],
    ['non-text type', { type: 7 }],
    ['oversized category', { category: 'c'.repeat(200) }],
    ['a list, not a map', ['/home'] as unknown as Record<string, unknown>],
  ])('drops a malformed route field: %s', async (_name, metadata) => {
    const { controller } = await inbox([row(1, { metadata })]);
    const list = await controller.getNotifications(me, {});
    expect(list.data[0].data).toEqual({});
  });

  it('falls back to the row channel and empty text for bare rows', async () => {
    const { controller } = await inbox([
      row(1, { metadata: null, channel: null, subject: '' }),
    ]);
    const list = await controller.getNotifications(me, {});
    expect(list.data[0]).toMatchObject({
      title: '',
      channels: [],
      data: {},
    });
  });
});

describe('phone notification inbox: caller and tenant scope (NI-2)', () => {
  it('lists and counts only the caller rows of this tenant', async () => {
    const { controller } = await inbox(scopedRows());
    const list = await controller.getNotifications(me, {});
    expect(list.data.map((n) => n.id)).toEqual([uuid(2), uuid(1)]);
    expect(list.meta.total).toBe(2);
    expect(await controller.getUnreadCount(me)).toEqual({ count: 2 });
  });

  it.each([
    ['another user', uuid(3)],
    ['another tenant', uuid(4)],
    ['a deleted row', uuid(5)],
  ])('never marks the row of %s', async (_name, id) => {
    const rows = scopedRows();
    const { controller, table } = await inbox(rows);
    expect(await controller.markAsRead(id, me)).toEqual({
      success: true,
      read: false,
    });
    expect(rows.every((r) => r.status === 'sent')).toBe(true);
    expect(table.update).not.toHaveBeenCalled();
  });

  it('writes with both the recipient and the tenant predicate', async () => {
    const { controller, table } = await inbox(scopedRows());
    await controller.markAsRead(uuid(1), me);
    expect(table.update).toHaveBeenCalledWith({
      where: { id: uuid(1), recipient_id: ME, tenant_id: TENANT_A },
      data: { status: 'read' },
    });
  });
});

describe('phone notification inbox: paging (NI-3)', () => {
  // Pairs share one instant, so only the id tie-break orders them.
  const many = () =>
    Array.from({ length: 130 }, (_, i) =>
      row(i + 1, {
        created_at: new Date(Date.UTC(2026, 0, 1, 0, 0, Math.floor(i / 2))),
      }),
    );

  it('serves at most 100 rows, then the rest once each', async () => {
    const { controller } = await inbox(many());
    const first = await controller.getNotifications(me, { limit: 500 });
    expect(first.data).toHaveLength(100);
    expect(first.meta).toMatchObject({ hasMore: true, total: 130 });
    const second = await controller.getNotifications(me, {
      limit: 500,
      after: first.meta.nextCursor ?? undefined,
    });
    expect(second.meta).toMatchObject({ hasMore: false, nextCursor: null });
    const ids = [...first.data, ...second.data].map((n) => n.id);
    expect(ids).toEqual(
      many()
        .reverse()
        .map((r) => r.id),
    );
  });
});

describe('phone notification inbox: cursor paging only (NI-3)', () => {
  /** The query class the route itself validates against. */
  const queryType = () =>
    (
      Reflect.getMetadata(
        'design:paramtypes',
        NotificationController.prototype,
        'getNotifications',
      ) as Type<unknown>[]
    )[1];

  const validate = (query: Record<string, string>) =>
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }).transform(query, { type: 'query', metatype: queryType(), data: '' });

  it('states its paging mode', async () => {
    const { controller } = await inbox(scopedRows());
    expect(await controller.getNotifications(me, {})).toMatchObject({
      pagination: 'LIVE_KEYSET',
    });
  });

  it.each([
    ['a page number', { page: '2' }],
    ['a malformed sort', { sort: 'created_at; drop' }],
    ['more than 100 rows', { limit: '101' }],
    ['an oversized cursor', { after: 'a'.repeat(2049) }],
  ])('refuses %s', async (_name, query: Record<string, string>) => {
    await expect(validate(query)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('accepts the published parameters, page number aside', async () => {
    await expect(
      validate({
        limit: '100',
        after: 'abc',
        before: 'abc',
        sort: 'created_at:desc',
        unreadOnly: 'true',
      }),
    ).resolves.toMatchObject({ limit: 100 });
  });

  it('answers mark-read with the released status', () => {
    expect(
      Reflect.getMetadata(
        '__httpCode__',
        NotificationController.prototype.markAsRead,
      ),
    ).toBe(200);
  });
});

describe('phone notification inbox: wire bodies the phone decodes', () => {
  /** What leaves the server: the handler result through the real interceptor. */
  async function onWire(
    handler: (typeof ROUTES)[number],
    method: 'GET' | 'POST',
    result: unknown,
  ): Promise<Record<string, unknown>> {
    const context = new ExecutionContextHost(
      [{ headers: {}, method, route: { path: '/' } }, { statusCode: 200 }],
      NotificationController,
      NotificationController.prototype[handler],
    );
    const body: unknown = await lastValueFrom(
      new ResponseInterceptor().intercept(context, {
        handle: () => of(result),
      }),
    );
    const wire = JSON.parse(JSON.stringify(body)) as Record<string, unknown>;
    if (wire.meta) wire.meta = { timestamp: '2026-01-01T00:00:00.000Z' };
    return wire;
  }

  it('matches the fixture the Flutter adapter test serves', async () => {
    const { controller } = await inbox([
      row(1),
      row(2, { status: 'read' }),
      // A message notification always records its conversation.
      row(3, {
        metadata: {
          route: '/messages/abc',
          type: 'message',
          id: 'abc',
          conversationId: uuid(900),
        },
      }),
    ]);
    const list = await controller.getNotifications(me, { limit: 2 });
    const count = await controller.getUnreadCount(me);
    const receipt = await controller.markAsRead(uuid(1), me);

    expect({
      list: await onWire('getNotifications', 'GET', list),
      unreadCount: await onWire('getUnreadCount', 'GET', count),
      markRead: await onWire('markAsRead', 'POST', receipt),
    }).toEqual(wireFixture);
  });
});

describe('phone notification inbox: truthful receipt (NI-4)', () => {
  it('answers read true only once the caller row is read', async () => {
    const { controller } = await inbox(scopedRows());
    const receipt = { success: true, read: true };
    expect(await controller.markAsRead(uuid(1), me)).toEqual(receipt);
    expect(await controller.markAsRead(uuid(1), me)).toEqual(receipt);
    expect(await controller.getUnreadCount(me)).toEqual({ count: 1 });
  });

  it('answers a missing id exactly like another person id', async () => {
    const { controller } = await inbox(scopedRows());
    expect(await controller.markAsRead(uuid(999), me)).toEqual(
      await controller.markAsRead(uuid(3), me),
    );
  });
});
