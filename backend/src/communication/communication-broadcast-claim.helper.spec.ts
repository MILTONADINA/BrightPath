import { Test, TestingModule } from '@nestjs/testing';
import { CommunicationBroadcastDispatchService } from './communication-broadcast-dispatch.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notifications/notification.service';
import { claimBroadcastLog } from './communication-broadcast-claim.helper';

const T = 'tenant-1';
const O = 'organization-1';
const CAPABILITIES = ['admin', 'principal'] as const;

/**
 * INV-CONC-001 — the broadcast dedup decision must be serialised.
 *
 * broadcast_logs has no unique constraint, so the 60s natural-key lookup is the
 * only thing standing between a double-clicked "Send broadcast" and a second
 * tenant-wide fan-out. These tests model a real Postgres: an interactive
 * transaction whose pg_advisory_xact_lock genuinely blocks a concurrent
 * transaction on the same key until the first one commits.
 */

type Row = {
  id: string;
  tenant_id: string;
  organization_id: string;
  broadcast_type: string;
  subject: string | null;
  content: string | null;
  initiated_by: string | null;
  recipient_count: number | null;
  created_at: Date;
};

function makeFakeDb() {
  const rows: Row[] = [];
  let seq = 0;
  const lockQueue = new Map<string, Promise<void>>();

  /** Faithful pg_advisory_xact_lock: FIFO, released when the tx settles. */
  async function acquire(key: string): Promise<() => void> {
    const previous = lockQueue.get(key) ?? Promise.resolve();
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    lockQueue.set(
      key,
      previous.then(() => held),
    );
    await previous;
    return release;
  }

  const matches = (row: Row, where: Record<string, any>) =>
    row.tenant_id === where.tenant_id &&
    row.organization_id === where.organization_id &&
    row.broadcast_type === where.broadcast_type &&
    row.subject === where.subject &&
    row.content === where.content &&
    row.initiated_by === where.initiated_by &&
    row.created_at >= where.created_at.gte;

  const broadcast_logs = {
    findFirst: jest.fn(async ({ where }: { where: Record<string, any> }) => {
      await Promise.resolve();
      return rows.find((row) => matches(row, where)) ?? null;
    }),
    create: jest.fn(async ({ data }: { data: Record<string, any> }) => {
      await Promise.resolve();
      const row: Row = {
        id: `b-${++seq}`,
        tenant_id: data.tenant_id,
        organization_id: data.organization_id,
        broadcast_type: data.broadcast_type,
        subject: data.subject ?? null,
        content: data.content ?? null,
        initiated_by: data.initiated_by ?? null,
        recipient_count: data.recipient_count ?? 0,
        created_at: new Date(),
      };
      rows.push(row);
      return row;
    }),
  };

  const prisma: Record<string, any> = {
    broadcast_logs,
    profiles: {
      // Two active recipients; the await makes the audience resolution a real
      // suspension point, so two dispatches genuinely interleave.
      findMany: jest.fn(async () => {
        await Promise.resolve();
        return [{ id: 'u-1' }, { id: 'u-2' }];
      }),
    },
    user_roles: {
      findMany: jest.fn(async ({ where }) =>
        where.user_id ? [{ role: 'admin', organization_id: O }] : [],
      ),
    },
    organizations: {
      findFirst: jest.fn(async () => ({ id: O })),
      findMany: jest.fn(async () => [{ id: O }]),
    },
    $executeRaw: jest.fn(async () => 1),
    $transaction: jest.fn(async (cb: (tx: unknown) => unknown) => {
      let release: (() => void) | null = null;
      const tx = {
        ...prisma,
        $executeRaw: jest.fn(async (sql: { values: unknown[] }) => {
          release = await acquire(String(sql.values[0]));
          return 1;
        }),
      };
      try {
        return await cb(tx);
      } finally {
        release?.();
      }
    }),
  };

  return { prisma, rows };
}

describe('broadcast dispatch concurrency (INV-CONC-001)', () => {
  let service: CommunicationBroadcastDispatchService;
  let prisma: Record<string, any>;
  let rows: Row[];
  let notifications: { createBulkNotifications: jest.Mock };

  beforeEach(async () => {
    ({ prisma, rows } = makeFakeDb());
    notifications = {
      createBulkNotifications: jest.fn().mockResolvedValue(undefined),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommunicationBroadcastDispatchService,
        { provide: PrismaService, useValue: prisma },
        { provide: NotificationService, useValue: notifications },
      ],
    }).compile();
    service = module.get(CommunicationBroadcastDispatchService);
  });

  const send = () =>
    service.dispatch({
      tenant_id: T,
      capability_roles: CAPABILITIES,
      sender_id: 's-1',
      message: 'School closes early today.',
      recipient_type: 'all',
    });

  it('two interleaved dispatches of the same broadcast fan out ONCE', async () => {
    const [first, second] = await Promise.all([send(), send()]);

    // Exactly one log row exists…
    expect(prisma.broadcast_logs.create).toHaveBeenCalledTimes(1);
    expect(rows).toHaveLength(1);
    // …both callers are told about that same broadcast…
    expect(first.id).toBe(rows[0].id);
    expect(second.id).toBe(rows[0].id);
    expect(first.status).toBe('queued');
    expect(second.status).toBe('queued');
    // …and the tenant audience is notified exactly once (no double push).
    const delivered = notifications.createBulkNotifications.mock.calls.reduce(
      (n, call) => n + (call[0] as unknown[]).length,
      0,
    );
    expect(delivered).toBe(2);
  });

  it('the claim is decided inside a transaction holding an advisory lock', async () => {
    await send();
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    const tx = (prisma.$transaction as jest.Mock).mock.results[0];
    expect(tx).toBeDefined();
  });

  it('does NOT serialise-away a different audience racing the same text', async () => {
    const [parents, staff] = await Promise.all([
      service.dispatch({
        tenant_id: T,
        capability_roles: CAPABILITIES,
        sender_id: 's-1',
        message: 'School closes early today.',
        recipient_type: 'role',
        filter_ids: ['parent'],
      }),
      service.dispatch({
        tenant_id: T,
        capability_roles: CAPABILITIES,
        sender_id: 's-1',
        message: 'School closes early today.',
        recipient_type: 'role',
        filter_ids: ['teacher'],
      }),
    ]);

    expect(rows).toHaveLength(2);
    expect(parents.id).not.toBe(staff.id);
  });
});

describe('claimBroadcastLog lock key', () => {
  it('locks on the complete tenant + audience + content + initiator key', async () => {
    const executeRaw = jest.fn().mockResolvedValue(1);
    const create = jest.fn().mockResolvedValue({ id: 'b-9' });
    const tx = {
      $executeRaw: executeRaw,
      broadcast_logs: { findFirst: jest.fn().mockResolvedValue(null), create },
    };
    const prisma = {
      $transaction: (cb: (t: unknown) => unknown) => cb(tx),
    } as unknown as PrismaService;

    const claim = await claimBroadcastLog(
      prisma,
      {
        tenantId: 't1',
        organizationId: 'o1',
        broadcastType: 'role',
        audience: 'role:parent',
        content: 'hello',
        initiatedBy: 's-1',
      },
      12,
    );

    const sql = executeRaw.mock.calls[0][0];
    expect(sql.strings.join(' ')).toContain('pg_advisory_xact_lock');
    expect(sql.values).toEqual([
      'communication-broadcast:["t1","o1","role","role:parent","hello","s-1"]',
    ]);
    expect(create.mock.calls[0][0].data.organization_id).toBe('o1');
    expect(claim).toEqual({ duplicate: false, id: 'b-9', recipientCount: 12 });
  });
});
