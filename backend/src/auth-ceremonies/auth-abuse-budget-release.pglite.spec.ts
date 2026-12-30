// INV-SEC-123 on a real PostgreSQL engine (PGlite in a child process): the
// charge statement returns the true time left and its window, and the
// give-back statement lowers exactly that window's counter, never below zero
// rows (an emptied row is removed). The statements are the ones
// AuthAbuseBudgetService emits, captured from the real service.
//
// Mutation: dropping the `count > 1` guard of the give-back (or the DELETE
// arm) makes the stored-count assertion fail.
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { PrismaService } from '../prisma/prisma.service';
import { AuthAbuseBudgetService } from './auth-abuse-budget.service';
import { AUTH_ABUSE_BUDGET_DDL } from './auth-abuse-budget.pglite-ddl.helper';

const RUNNER = join(__dirname, 'auth-abuse-budget-release.pglite-runner.mjs');
const CHARGE = {
  scope: 'password-login:pair',
  subject: 'victim@school.example',
  limit: 5,
  windowSeconds: 900,
};

interface Captured {
  kind: 'charge' | 'release';
  text: string;
  values: unknown[];
}

describe('INV-SEC-123 charge and give-back SQL on a real engine', () => {
  it('a charge returns count, window and true time left; give-backs lower the same row and remove it at zero', async () => {
    const captured: Captured[] = [];
    const prisma = Object.assign(Object.create(PrismaService.prototype), {
      $queryRaw: (q: { text: string; values: unknown[] }) => {
        captured.push({ kind: 'charge', text: q.text, values: q.values });
        return Promise.resolve([
          { count: 1, window_start: new Date(0), retry_after_seconds: 1 },
        ]);
      },
      $executeRaw: (q: { text: string; values: unknown[] }) => {
        captured.push({ kind: 'release', text: q.text, values: q.values });
        return Promise.resolve(1);
      },
    });
    const service = new AuthAbuseBudgetService(prisma);
    const config = { hashKey: Buffer.alloc(32, 7) };
    const first = await service.chargeOrdered(config, [CHARGE]);
    await service.chargeOrdered(config, [CHARGE]);
    // Three give-backs against two charges: the second empties the row, the
    // third finds nothing and must be a no-op, not a negative count.
    await service.release(first.tickets);
    await service.release(first.tickets);
    await service.release(first.tickets);

    const statements = captured.map((c) => ({
      kind: c.kind,
      text: c.text,
      // Tickets carry the placeholder window; the engine's real one is used.
      values: c.values.map((v) =>
        c.kind === 'release' && v instanceof Date ? '$LAST_WINDOW' : v,
      ),
    }));
    const out = JSON.parse(
      execFileSync('node', [RUNNER], {
        input: JSON.stringify({ ddl: AUTH_ABUSE_BUDGET_DDL, statements }),
        encoding: 'utf8',
      }),
    ) as {
      steps: Array<{
        kind: string;
        rows: Array<{ count?: number; retry?: number }>;
      }>;
      stored: number[];
    };
    expect(
      out.steps.filter((s) => s.kind === 'charge').map((s) => s.rows[0].count),
    ).toEqual([1, 2]);
    const retry = out.steps[0].rows[0].retry ?? 0;
    expect(retry).toBeGreaterThan(0);
    expect(retry).toBeLessThanOrEqual(900);
    // Two charges, one give-back leaves 1; the second removes the row; the
    // third is a no-op. Nothing is left stored.
    expect(out.stored).toEqual([]);
  });
});
