/**
 * F7 (AUTH-014) and F8 (AUTH-016): the web recovery routes sit behind the same
 * durable ceremony budget as the other ceremonies, and every budget key builder
 * folds one mailbox to one key. The attack runs against the real guard and the
 * route templates read from the real controller metadata.
 */
import { Logger } from '@nestjs/common';
import { PATH_METADATA } from '@nestjs/common/constants';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import type { ThrottlerStorage } from '@nestjs/throttler';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { RecoveryCeremonyController } from '../../auth/web-ceremonies/recovery-ceremony.controller';
import { normalizeMailbox } from '../../auth-ceremonies/ceremony-hash.helper';
import { passkeyBudgetIdentifier } from '../../auth/passkey-authentication.helper';
import { signupVerificationMailbox } from '../../communication/email/system-email/resolvers/signup-verification-code.template';
import { systemEmailRecipientKey } from '../../communication/email/system-email/system-email-budget.helper';
import { normaliseIdentifier } from '../abuse-budget/abuse-budget-policy.helper';
import { identifierBudgetKey } from '../graph-session-custody-policy-helper';
import { normalizeBudgetIdentifier } from './budget-identifier.helper';
import { LoginBudgetGuard } from './login-budget.guard';

const PLANNING: Record<string, string> = {
  AUTH_LOGIN_IDENTIFIER_LIMIT: '5',
  AUTH_LOGIN_IDENTIFIER_WINDOW_SECONDS: '900',
  AUTH_LOGIN_ADDRESS_LIMIT_PER_MINUTE: '60',
  AUTH_LOGIN_GLOBAL_LIMIT_PER_MINUTE: '300',
  AUTH_CEREMONY_IDENTIFIER_LIMIT: '3',
  AUTH_CEREMONY_IDENTIFIER_WINDOW_SECONDS: '900',
  AUTH_CEREMONY_ADDRESS_LIMIT_PER_MINUTE: '4',
  AUTH_BUDGET_ADDRESS_MEASUREMENT_ID: 'LB-34-test',
};

class FakeStorage implements ThrottlerStorage {
  readonly hits = new Map<string, number>();
  increment(key: string) {
    const totalHits = (this.hits.get(key) ?? 0) + 1;
    this.hits.set(key, totalHits);
    return Promise.resolve({
      totalHits,
      timeToExpire: 1,
      isBlocked: false,
      timeToBlockExpire: 0,
    });
  }
}

/** The route template exactly as Nest registers it for a handler. */
function templateOf(handler: keyof RecoveryCeremonyController): string {
  const prefix = Reflect.getMetadata(PATH_METADATA, RecoveryCeremonyController);
  const method = Reflect.getMetadata(
    PATH_METADATA,
    RecoveryCeremonyController.prototype[handler],
  );
  return `/api/v1/${prefix}/${method}`;
}

function ctx(path: string, body: unknown, ip: string) {
  const req = { route: { path }, body, ip };
  const res = { setHeader: () => undefined };
  return new ExecutionContextHost([req, res]);
}

async function attempt(
  guard: LoginBudgetGuard,
  path: string,
  body: unknown,
  ip: string,
): Promise<DomainException | null> {
  try {
    await guard.canActivate(ctx(path, body, ip));
    return null;
  } catch (error) {
    return error as DomainException;
  }
}

describe('F7/F8 recovery budget and one identifier normaliser', () => {
  const saved: Record<string, string | undefined> = {};
  let storage: FakeStorage;
  let guard: LoginBudgetGuard;

  beforeEach(() => {
    for (const k of Object.keys(PLANNING)) saved[k] = process.env[k];
    Object.assign(process.env, PLANNING);
    storage = new FakeStorage();
    guard = new LoginBudgetGuard(storage);
    for (const level of ['log', 'warn', 'error'] as const) {
      jest.spyOn(Logger.prototype, level).mockImplementation(() => undefined);
    }
  });
  afterEach(() => {
    for (const k of Object.keys(PLANNING)) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
    jest.restoreAllMocks();
  });

  // CTO-LOGIN-BUDGET-001 (changed expectation): the strict allowance is per
  // (identifier, address); a third party naming a victim from one address no
  // longer refuses the victim's recovery from every other address.
  it('refuses recovery/start after the allowance for one identifier from one address', async () => {
    const path = templateOf('startRecovery');
    expect(path).toBe('/api/v1/auth/web-session/recovery/start');
    const body = { email: 'victim@school.test' };
    for (let i = 1; i <= 3; i++) {
      expect(await attempt(guard, path, body, '198.51.100.1')).toBeNull();
    }
    const refused = await attempt(guard, path, body, '198.51.100.1');
    expect(refused?.getResponse()).toMatchObject({
      code: ErrorCode.AUTH_RATE_LIMITED,
    });
    // The owner, from another address, is not locked out by the attacker.
    expect(await attempt(guard, path, body, '198.51.100.99')).toBeNull();
  });

  it('SEC-091 gives plus-tag recovery variants the same fourth refusal as a plain mailbox', async () => {
    const path = templateOf('startRecovery');
    for (const email of ['a+1@x.test', 'a+2@x.test', 'A+3@X.TEST']) {
      expect(await attempt(guard, path, { email }, '198.51.100.1')).toBeNull();
    }
    const taggedFourth = await attempt(
      guard,
      path,
      { email: 'a@x.test' },
      '198.51.100.1',
    );
    for (let i = 0; i < 3; i++) {
      expect(
        await attempt(guard, path, { email: 'b@x.test' }, '198.51.100.2'),
      ).toBeNull();
    }
    const plainFourth = await attempt(
      guard,
      path,
      { email: 'b@x.test' },
      '198.51.100.2',
    );
    expect(taggedFourth?.getResponse()).toMatchObject({
      code: ErrorCode.AUTH_RATE_LIMITED,
    });
    expect(taggedFourth?.getResponse()).toEqual(plainFourth?.getResponse());
  });

  it('CTO-LOGIN-BUDGET-001 bounds recovery for one identifier across addresses at the ceiling (4x the allowance)', async () => {
    const path = templateOf('startRecovery');
    const body = { email: 'victim@school.test' };
    const outcomes: Array<DomainException | null> = [];
    for (let i = 0; i < 14; i++) {
      outcomes.push(await attempt(guard, path, body, `192.0.2.${i + 1}`));
    }
    expect(outcomes.slice(0, 12).every((o) => o === null)).toBe(true);
    expect(outcomes[12]?.getResponse()).toMatchObject({
      code: ErrorCode.AUTH_RATE_LIMITED,
    });
  });

  it('refuses recovery/start and recovery/complete past the per-address ceiling', async () => {
    const refusedPerHandler: number[] = [];
    for (const [n, handler] of (
      ['startRecovery', 'completeRecovery'] as const
    ).entries()) {
      const path = templateOf(handler);
      const results: Array<DomainException | null> = [];
      for (let i = 0; i < 6; i++) {
        results.push(
          await attempt(
            guard,
            path,
            { email: `u${i}${handler}@x.test` },
            `192.0.2.${n + 1}`,
          ),
        );
      }
      refusedPerHandler.push(results.filter((r) => r !== null).length);
    }
    expect(refusedPerHandler).toEqual([2, 2]);
  });

  it('gives the same refusal for an existing and an unknown account', async () => {
    const path = templateOf('startRecovery');
    const refusals: unknown[] = [];
    for (const email of ['exists@school.test', 'nobody@school.test']) {
      for (let i = 0; i < 3; i++) {
        await attempt(guard, path, { email }, '203.0.113.7');
      }
      const refused = await attempt(guard, path, { email }, '203.0.113.7');
      refusals.push(refused?.getResponse());
    }
    expect(refusals[0]).toBeDefined();
    expect(refusals[0]).toEqual(refusals[1]);
  });

  it('shares one budget across case, spacing, width and unicode forms', async () => {
    const path = templateOf('startRecovery');
    const variants = [
      'caf\u00e9@school.test',
      'CAF\u00c9@school.test',
      ' cafe\u0301@school.test ',
      'ＣＡＦ\u00c9@school.test',
    ];
    const outcomes: Array<DomainException | null> = [];
    for (const email of variants) {
      outcomes.push(await attempt(guard, path, { email }, '198.51.100.7'));
    }
    expect(outcomes.slice(0, 3).every((o) => o === null)).toBe(true);
    expect(outcomes[3]?.getResponse()).toMatchObject({
      code: ErrorCode.AUTH_RATE_LIMITED,
    });
  });

  it('every budget key builder folds one mailbox to one value', () => {
    const forms = [
      'K\u00e9l@School.test',
      ' ke\u0301l@school.test ',
      'ＫÉＬ@school.test',
    ];
    const key = Buffer.alloc(32, 7);
    const builders: Array<(v: string) => string> = [
      (v) => identifierBudgetKey('ceremony', v),
      normalizeMailbox,
      signupVerificationMailbox,
      normaliseIdentifier,
      normalizeBudgetIdentifier,
      (v) => systemEmailRecipientKey(key, v),
      (v) => passkeyBudgetIdentifier({ email: v }),
    ];
    const distinctPerBuilder = builders.map(
      (build) => new Set(forms.map((f) => build(f))).size,
    );
    expect(distinctPerBuilder).toEqual(builders.map(() => 1));
    expect(distinctPerBuilder).toHaveLength(7);
  });
});
