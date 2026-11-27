import { updateCalendarEventAtomically } from './calendar-event-update-write.helper';

describe('calendar partial-date arbitration (INV-CONC-001)', () => {
  it('serializes contenders and validates the second patch against the winner', async () => {
    let row = {
      start_date: new Date('2026-01-01T00:00:00.000Z'),
      end_date: new Date('2026-01-10T00:00:00.000Z'),
    };
    let lockTail = Promise.resolve();
    const lockSql: string[] = [];
    const prisma: any = {
      $transaction: jest.fn(
        async (operation: (tx: any) => Promise<unknown>) => {
          let release: (() => void) | undefined;
          const tx = {
            $executeRaw: jest.fn(
              async (sql: { strings: readonly string[] }) => {
                lockSql.push(sql.strings.join(' '));
                const predecessor = lockTail;
                lockTail = new Promise<void>((resolve) => (release = resolve));
                await predecessor;
              },
            ),
            calendar_events: {
              findFirst: jest.fn(async () => ({ ...row })),
              update: jest.fn(async ({ data }: any) => {
                row = {
                  start_date:
                    (data.start_date as Date | undefined) ?? row.start_date,
                  end_date: (data.end_date as Date | undefined) ?? row.end_date,
                };
                return { id: 'event-1', tenant_id: 'tenant-1', ...row };
              }),
            },
          };
          try {
            return await operation(tx);
          } finally {
            release?.();
          }
        },
      ),
    };

    const startPatch = updateCalendarEventAtomically(
      prisma,
      'event-1',
      'tenant-1',
      { start_date: new Date('2026-01-08T00:00:00.000Z') },
      { startDate: new Date('2026-01-08T00:00:00.000Z') },
    );
    const endPatch = updateCalendarEventAtomically(
      prisma,
      'event-1',
      'tenant-1',
      { end_date: new Date('2026-01-05T00:00:00.000Z') },
      { endDate: new Date('2026-01-05T00:00:00.000Z') },
    );
    const results = await Promise.allSettled([startPatch, endPatch]);

    expect(results.map((result) => result.status)).toEqual([
      'fulfilled',
      'rejected',
    ]);
    expect(row.start_date.toISOString()).toBe('2026-01-08T00:00:00.000Z');
    expect(row.end_date.toISOString()).toBe('2026-01-10T00:00:00.000Z');
    expect(lockSql).toHaveLength(2);
    expect(lockSql.every((sql) => sql.includes('pg_advisory_xact_lock'))).toBe(
      true,
    );
  });
});
