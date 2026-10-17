import {
  advanceConversationReadWatermark,
  createConversationWithArbitration,
} from './conversation-write-concurrency.helper';
import { ConversationType } from './dto/conversation-crud.dto';

describe('conversation write concurrency (INV-CONC-001)', () => {
  it('serializes two direct-thread creates and rechecks after the winner', async () => {
    const rows: Array<{ id: string; type: string; title: null }> = [];
    const queues = new Map<string, Promise<void>>();
    let nextId = 1;

    const prisma = {
      $transaction: jest.fn(
        async (work: (tx: Record<string, unknown>) => Promise<unknown>) => {
          let release: (() => void) | undefined;
          const tx = {
            $queryRaw: jest.fn(async (sql: { values: unknown[] }) => {
              const key = String(sql.values[0]);
              const previous = queues.get(key) ?? Promise.resolve();
              let unlock!: () => void;
              const held = new Promise<void>((resolve) => (unlock = resolve));
              queues.set(
                key,
                previous.then(() => held),
              );
              await previous;
              release = unlock;
              return [{ pg_advisory_xact_lock: null }];
            }),
            conversations: {
              findFirst: jest.fn(async () => rows[0] ?? null),
              updateMany: jest.fn().mockResolvedValue({ count: 1 }),
              create: jest.fn(async () => {
                await new Promise<void>((resolve) => setImmediate(resolve));
                const row = {
                  id: `conversation-${nextId++}`,
                  type: 'direct',
                  title: null,
                };
                rows.push(row);
                return row;
              }),
            },
            conversation_participants: {
              createMany: jest.fn().mockResolvedValue({ count: 2 }),
              updateMany: jest.fn().mockResolvedValue({ count: 2 }),
            },
          };
          try {
            return await work(tx);
          } finally {
            release?.();
          }
        },
      ),
    };

    const create = () =>
      createConversationWithArbitration(
        prisma as never,
        {
          type: ConversationType.DIRECT,
          participant_ids: ['user-b'],
        },
        'user-a',
        'tenant-a',
        ['user-a', 'user-b'],
      );

    const [first, second] = await Promise.all([create(), create()]);
    expect(first.id).toBe(second.id);
    expect(rows).toHaveLength(1);
  });

  it('advances a read watermark atomically with GREATEST and full scope', async () => {
    const executeRaw = jest.fn().mockResolvedValue(1);
    const readAt = new Date('2026-08-22T12:00:00.000Z');
    await advanceConversationReadWatermark(
      { $executeRaw: executeRaw } as never,
      'conversation-a',
      'user-a',
      'tenant-a',
      readAt,
    );

    const sql = executeRaw.mock.calls[0][0] as {
      strings: string[];
      values: unknown[];
    };
    const text = sql.strings.join(' ');
    expect(text).toContain('GREATEST');
    expect(text).toContain('COALESCE(last_read_at');
    expect(text).toContain('conversation_id');
    expect(text).toContain('user_id');
    expect(text).toContain('tenant_id');
    expect(sql.values).toEqual([
      readAt,
      readAt,
      'conversation-a',
      'user-a',
      'tenant-a',
    ]);
  });
});
