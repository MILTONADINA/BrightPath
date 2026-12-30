/**
 * CTO-LOGIN-BUDGET-001 / INV-SEC-123 for the durable recovery ceremony: the
 * real RecoveryService and the real AuthAbuseBudgetService over a counter
 * table twin, asserting what actually gets issued (the answer is 202 either
 * way). Round 1b AE-01 recovery half; recovery has no give-back behind it, so
 * the narrow-to-wide early stop is its only protection for shared counters.
 */
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { AuthAbuseBudgetService } from './auth-abuse-budget.service';
import {
  APPROVED_ENV,
  MemoryCeremonyStore,
} from './auth-ceremonies.fixtures.spec-helper';
import { loadCeremonyConfig } from './ceremony-lifetimes.config';
import { sharedBudgetTable } from './password-login.fixtures.spec-helper';
import { RecoveryService } from './recovery.service';

const OWNER = '00000000-0000-4000-8000-000000000013';
const MAILBOX = 'owner@school.example';

function recovery(env: Record<string, string> = APPROVED_ENV) {
  const table = sharedBudgetTable();
  const store = new MemoryCeremonyStore();
  const sent: string[] = [];
  const prisma = Object.assign(
    Object.create(PrismaService.prototype) as PrismaService,
    { public_users: { findMany: () => Promise.resolve([{ id: OWNER }]) } },
  );
  const service = new RecoveryService(
    prisma,
    new AuthAbuseBudgetService(table.db),
    store.asStore(),
    loadCeremonyConfig(env),
    {
      send: () => {
        sent.push('mail');
        return Promise.resolve(true);
      },
    },
  );
  const from = (source: string) => ({
    origin: 'https://portal.example',
    source,
  });
  const scopeCount = (scope: string) =>
    table.seen.filter((values) => values[1] === scope).length;
  return { service, store, sent, from, scopeCount };
}

describe('AE-01 recovery half: a third party cannot spend the owner recovery', () => {
  it('three requests from one address spend the account allowance, but all three mails went to the owner and the allowance is the feature-42 limit, not more', async () => {
    const r = recovery();
    for (let i = 0; i < 3; i += 1) {
      await r.service.request(MAILBOX, r.from('203.0.113.9'));
    }
    // The owner's mailbox holds three live links: every one of them works.
    expect(r.sent).toHaveLength(3);
    expect(r.store.rows).toHaveLength(3);
    // A fourth request from anywhere is over the account limit (3 per hour).
    await expect(
      r.service.request(MAILBOX, r.from('198.51.100.20')),
    ).rejects.toMatchObject({ code: ErrorCode.AUTH_CEREMONY_BUDGET_EXHAUSTED });
    expect(r.store.rows).toHaveLength(3);
    expect(r.sent).toHaveLength(3);
  });

  it('requests spread over many addresses stop at the account limit (3 per window, feature 42)', async () => {
    const r = recovery();
    const results: boolean[] = [];
    for (let i = 0; i < 6; i += 1) {
      results.push(
        await r.service
          .request(MAILBOX, r.from(`192.0.2.${i + 1}`))
          .then(() => true)
          .catch(() => false),
      );
    }
    expect(results.slice(0, 3).every(Boolean)).toBe(true);
    expect(results.slice(3).every((ok) => !ok)).toBe(true);
    expect(r.sent).toHaveLength(3);
  });

  it('INV-SEC-123: attempts a narrower budget refused never reach the source, ceiling or global counters', async () => {
    const r = recovery();
    for (let i = 0; i < 50; i += 1) {
      await r.service
        .request(MAILBOX, r.from('203.0.113.9'))
        .catch(() => undefined);
    }
    // Only the first three (admitted) attempts reached the wider budgets.
    expect(r.scopeCount('recovery:global')).toBe(3);
    expect(r.scopeCount('recovery:source')).toBe(3);
    expect(r.scopeCount('recovery:account')).toBe(3);
  });
});
