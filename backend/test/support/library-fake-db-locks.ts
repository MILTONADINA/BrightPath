import { Prisma } from '@prisma/client';

// ---------------------------------------------------------------------------
// Row locks with deadlock detection.
// ---------------------------------------------------------------------------
export class FakeTxn {
  readonly held = new Set<object>();
  waitingOn: FakeTxn | null = null;
}
export const lockOwner = new WeakMap<object, FakeTxn>();
export const lockWaiters = new WeakMap<object, Array<() => void>>();

export const FAKE_STATS = { deadlocks: 0 };

/** What PrismaPg reports for SQLSTATE 40P01 (the shape pg-error.util understands). */
export function deadlockError() {
  FAKE_STATS.deadlocks += 1;
  return new Prisma.PrismaClientKnownRequestError(
    'Raw query failed. Code: `40P01`. Message: `deadlock detected`',
    {
      code: 'P2010',
      clientVersion: 'test',
      meta: {
        driverAdapterError: {
          cause: {
            originalCode: '40P01',
            originalMessage: 'deadlock detected',
          },
        },
      },
    },
  );
}

export async function lockRow(
  txn: FakeTxn | undefined,
  row: object,
): Promise<void> {
  if (!txn) return; // autocommit: the statement holds nothing afterwards
  for (;;) {
    const owner = lockOwner.get(row);
    if (!owner || owner === txn) {
      lockOwner.set(row, txn);
      txn.held.add(row);
      return;
    }
    // Waiting for `owner` closes a cycle if `owner` (transitively) waits for us.
    for (let at: FakeTxn | null = owner; at; at = at.waitingOn) {
      if (at === txn) throw deadlockError();
    }
    txn.waitingOn = owner;
    await new Promise<void>((resolve) => {
      const waiting = lockWaiters.get(row) ?? [];
      waiting.push(resolve);
      lockWaiters.set(row, waiting);
    });
    txn.waitingOn = null;
  }
}

export function releaseLocks(txn: FakeTxn): void {
  for (const row of txn.held) {
    lockOwner.delete(row);
    for (const wake of lockWaiters.get(row)?.splice(0) ?? []) wake();
  }
  txn.held.clear();
}
