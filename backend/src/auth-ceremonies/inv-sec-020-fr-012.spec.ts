import 'reflect-metadata';
import type { ExecutionContext } from '@nestjs/common';
import { Logger } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import { AuthAbuseBudgetService } from './auth-abuse-budget.service';
import {
  APPROVED_ENV,
  SECRET_CANARY,
} from './auth-ceremonies.fixtures.spec-helper';
import {
  loadCeremonyConfig,
  type CeremonyConfig,
} from './ceremony-lifetimes.config';
import {
  inventoryCredentialMaterial,
  QUARANTINED_CREDENTIAL_COLUMNS,
} from './credential-material-inventory.helper';
import { LegacyCredentialWriteGuard } from './legacy-credential-write.guard';
import {
  outcome,
  passwordLoginHarness,
} from './password-login.fixtures.spec-helper';

const config = (
  loadCeremonyConfig(APPROVED_ENV) as { ok: true; config: CeremonyConfig }
).config;
const NAT = '198.51.100.20';

function sharedTable() {
  const rows = new Map<string, number>();
  const seen: unknown[][] = [];
  const db = {
    $queryRaw: async (sql: { values?: unknown[] }) => {
      const values = sql.values ?? [];
      seen.push(values);
      const k = String(values[0]);
      rows.set(k, (rows.get(k) ?? 0) + 1);
      return [{ count: rows.get(k) }];
    },
  };
  return { db: db as unknown as PrismaService, seen };
}
const charge = (subject: string) => ({
  scope: 'recovery:account',
  subject,
  limit: 3,
  windowSeconds: 3600,
});
const httpCtx = (method: string) =>
  ({
    switchToHttp: () => ({ getRequest: () => ({ method }) }),
  }) as unknown as ExecutionContext;

describe('INV-SEC-020 FR-012: primary-authentication failures stay identity-opaque', () => {
  it('INV-SEC-020 FR-012: unknown, disabled, credential-less and wrong-password sign-ins are byte-identical 401s', async () => {
    const h = passwordLoginHarness();
    const results = await Promise.all(
      [
        ['unknown@school.example', 'p'],
        ['disabled@school.example', 'x'],
        ['nocred@school.example', 'p'],
        ['staff@school.example', 'wrong'],
      ].map(([e, p], i) => outcome(h.signIn(e, p, `10.0.0.${i + 1}`))),
    );
    expect(new Set(results.map((r) => JSON.stringify(r))).size).toBe(1);
    expect(results[0].status).toBe(401);
  });

  it('INV-SEC-020 FR-012: an exhausted budget answers the same 429 for a real and an unknown account', async () => {
    const h = passwordLoginHarness();
    const answers = [];
    for (const email of ['staff@school.example', 'unknown@school.example']) {
      for (let i = 0; i < 5; i++) await outcome(h.signIn(email, 'x', NAT));
      answers.push(await outcome(h.signIn(email, 'x', NAT)));
    }
    expect(answers[0]).toEqual(answers[1]);
    expect(answers[0].status).toBe(429);
  });
});

describe('INV-SEC-014 FR-012: pre-authentication ceremonies are isolated and abuse-bounded with durable budgets', () => {
  it('INV-SEC-014 FR-012: one budget is shared by two service instances over one durable table', async () => {
    const t = sharedTable();
    const [a, b] = [
      new AuthAbuseBudgetService(t.db),
      new AuthAbuseBudgetService(t.db),
    ];
    const answers = [];
    for (const svc of [a, b, a, b])
      answers.push(await svc.charge(config, [charge('victim@school.example')]));
    expect(answers).toEqual([true, true, true, false]);
  });

  it('INV-SEC-014 FR-012: exhausting one identifier leaves another identifier admitted and stores no clear identifier', async () => {
    const t = sharedTable();
    const svc = new AuthAbuseBudgetService(t.db);
    for (let i = 0; i < 5; i++)
      await svc.charge(config, [charge('victim@school.example')]);
    await expect(
      svc.charge(config, [charge('colleague@school.example')]),
    ).resolves.toBe(true);
    expect(JSON.stringify(t.seen)).not.toMatch(/victim@|colleague@/);
  });

  it('INV-SEC-014 FR-012: a budget-store failure is degraded (429, provider never called), never open', async () => {
    const h = passwordLoginHarness();
    h.budgetTable.fail();
    const log = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    const r = await outcome(
      h.signIn('staff@school.example', 'correct horse', NAT),
    );
    log.mockRestore();
    expect(r.status).toBe(429);
    expect((r.body as { code: string }).code).toBe(
      ErrorCode.AUTH_CEREMONY_BUDGET_EXHAUSTED,
    );
    expect(h.provider.calls).toHaveLength(0);
  });

  it('INV-SEC-014 FR-012: no password, TOTP seed or backup-code material is written or inventoried by value', async () => {
    const h = passwordLoginHarness();
    h.provider.setPassword('staff@school.example', SECRET_CANARY);
    await h.signIn('staff@school.example', SECRET_CANARY, NAT);
    expect(JSON.stringify(h.writes)).not.toContain(SECRET_CANARY);

    const db = {
      $queryRaw: jest.fn(
        async (
          sql: { sql?: string; strings?: string[] } | readonly string[],
        ) => {
          const text = Array.isArray(sql)
            ? sql.join('?')
            : ((sql as { sql?: string }).sql ??
              ((sql as { strings?: string[] }).strings ?? []).join('?'));
          if (text.includes('information_schema')) {
            return QUARANTINED_CREDENTIAL_COLUMNS.map((c) => ({
              table_name: c.table,
              column_name: c.column,
            }));
          }
          return [{ n: 2 }];
        },
      ),
    };
    const inventory = await inventoryCredentialMaterial(db as never);
    expect(inventory).toHaveLength(QUARANTINED_CREDENTIAL_COLUMNS.length);
    for (const e of inventory)
      expect(Object.keys(e).sort()).toEqual([
        'column',
        'populatedRows',
        'present',
        'table',
      ]);
    expect(QUARANTINED_CREDENTIAL_COLUMNS.map((c) => c.column)).toEqual(
      expect.arrayContaining([
        'secret',
        'backup_codes',
        'secret_encrypted',
        'code_hash',
      ]),
    );
  });

  it('INV-SEC-014 FR-012: legacy TOTP and backup-code write routes are denied with the single disabled response', () => {
    const guard = new LegacyCredentialWriteGuard();
    expect(guard.canActivate(httpCtx('GET'))).toBe(true);
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      expect(() => guard.canActivate(httpCtx(method))).toThrow(
        expect.objectContaining({
          response: expect.objectContaining({
            code: ErrorCode.RELEASE_OPERATION_DISABLED,
          }),
        }),
      );
    }
  });
});
