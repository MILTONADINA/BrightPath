/**
 * BP-IDENTITY-RECOVERY-001 with BP-IDENTITY-MFA-001 (OWNER-IDENTITY-001
 * Option A), feature-05 recovery path: completing a recovery or setup link
 * keeps the provider TOTP factor, writes no MFA elevation and fences every
 * session (bff_revoke_all), so a required-MFA principal must verify TOTP again
 * after recovery.
 */
import type { PrismaService } from '../prisma/prisma.service';
import type { AuthAbuseBudgetService } from './auth-abuse-budget.service';
import {
  APPROVED_ENV,
  MemoryBudgets,
  MemoryCeremonyStore,
  prismaDouble,
  SandboxProvider,
} from './auth-ceremonies.fixtures.spec-helper';
import { loadCeremonyConfig } from './ceremony-lifetimes.config';
import { RecoveryCompletionService } from './recovery-completion.service';
import { RecoveryService } from './recovery.service';

const ORIGIN = 'https://portal.example';
const CTX = { origin: ORIGIN, source: '203.0.113.7' };
const USER = '00000000-0000-4000-8000-000000000001';

async function recovered() {
  const config = loadCeremonyConfig(APPROVED_ENV);
  const store = new MemoryCeremonyStore();
  const budgets = new MemoryBudgets() as unknown as AuthAbuseBudgetService;
  const provider = new SandboxProvider();
  provider.factors.set(USER, [
    { factorId: 'totp-1', type: 'totp', verified: true },
  ]);
  const sent: string[] = [];
  const { db, queries } = prismaDouble({
    public_users: { findFirst: async () => ({ id: USER }) },
  });
  const prisma = db as unknown as PrismaService;
  const recovery = new RecoveryService(
    prisma,
    budgets,
    store.asStore(),
    config,
    {
      send: async (m) => {
        sent.push(m.token);
        return true;
      },
    },
  );
  const completion = new RecoveryCompletionService(
    prisma,
    budgets,
    store.asStore(),
    config,
    provider,
  );
  await recovery.request('admin@school.example', CTX);
  await new Promise((r) => setImmediate(r));
  queries.length = 0;
  const result = await completion.complete(
    'recovery',
    {
      token: sent[0],
      new_password: 'Correct-Horse-Battery-9!',
      intent_id: 'intent-rec-mfa-01',
    },
    CTX,
  );
  return { result, provider, queries };
}

describe('BP-IDENTITY-RECOVERY-001 feature-05 recovery keeps the factor and grants no assurance', () => {
  it('BP-IDENTITY-RECOVERY-001 completion leaves the verified TOTP factor in place', async () => {
    const { result, provider } = await recovered();
    expect(result).toEqual({
      status: 'completed',
      reauthentication_required: true,
    });
    expect(provider.factors.get(USER)).toEqual([
      { factorId: 'totp-1', type: 'totp', verified: true },
    ]);
    expect(provider.calls).toEqual([`setPassword:${USER}`]);
  });

  it('BP-IDENTITY-RECOVERY-001 completion writes no elevation and fences every session', async () => {
    const { queries, provider } = await recovered();
    expect(queries.some((q) => q.includes('auth_mfa_elevate('))).toBe(false);
    expect(queries.some((q) => q.includes('bff_revoke_all'))).toBe(true);
    expect(provider.revoked).toEqual([USER]);
  });
});
