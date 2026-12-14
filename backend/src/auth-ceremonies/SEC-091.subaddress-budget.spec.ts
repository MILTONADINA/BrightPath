import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { normalizeBudgetIdentifier } from '../common/session-custody/budget-identifier.helper';
import { normaliseIdentifier } from '../common/abuse-budget/abuse-budget-policy.helper';
import {
  identifierBudgetKey,
  unfamiliarBudgetKey,
} from '../common/session-custody/login-budget.helper';
import { pairBudgetKey } from '../common/session-custody/login-budget-guard.helper';
import { familiarMarkerKey } from '../common/session-custody/login-familiar-address.helper';
import { passkeyBudgetIdentifier } from '../auth/passkey-authentication.helper';
import { signupVerificationMailbox } from '../communication/email/system-email/resolvers/signup-verification-code.template';
import { onboardingVerificationMailbox } from '../communication/email/system-email/resolvers/onboarding-verification-code.template';
import { systemEmailRecipientKey } from '../communication/email/system-email/system-email-budget.helper';
import { APPROVED_ENV } from './auth-ceremonies.fixtures.spec-helper';
import { AuthAbuseBudgetService } from './auth-abuse-budget.service';
import { AuthCeremonyStore } from './auth-ceremony.store';
import { normalizeMailbox } from './ceremony-hash.helper';
import { loadCeremonyConfig } from './ceremony-lifetimes.config';
import { passwordLoginCharges } from './password-login-budget.helper';
import { RecoveryService } from './recovery.service';

const VARIANTS = ['a+1@x.test', 'a+2@x.test', 'A+3@X.TEST', 'a@x.test'];
const CTX = { origin: 'https://portal.example', source: '203.0.113.7' };

function recoveryHarness(exists: boolean) {
  const counts = new Map<string, number>();
  const findMany = jest
    .fn()
    .mockResolvedValue(exists ? [{ id: 'user-1' }] : []);
  const prisma: PrismaService = Object.assign(
    Object.create(PrismaService.prototype),
    {
      public_users: { findMany },
      $queryRaw: (sql: Prisma.Sql) => {
        const id = String(sql.values[0]);
        const count = (counts.get(id) ?? 0) + 1;
        counts.set(id, count);
        return Promise.resolve([{ count }]);
      },
    },
  );
  const issue = jest.fn().mockResolvedValue(new Date(600_000));
  const store: AuthCeremonyStore = Object.assign(
    Object.create(AuthCeremonyStore.prototype),
    { issue, event: jest.fn().mockResolvedValue(undefined) },
  );
  const send = jest.fn().mockResolvedValue(true);
  const service = new RecoveryService(
    prisma,
    new AuthAbuseBudgetService(prisma),
    store,
    loadCeremonyConfig(APPROVED_ENV),
    { send },
  );
  return { service, findMany, issue, send };
}

async function requestResult(service: RecoveryService, email: string) {
  try {
    return await service.request(email, CTX);
  } catch (error) {
    if (!(error instanceof DomainException)) throw error;
    return { status: error.getStatus(), body: error.getResponse() };
  }
}

describe('SEC-091 mailbox aliases share budgets, never identity or delivery', () => {
  it.each([true, false])(
    'recovery refuses the tagged fourth exactly like the plain fourth (exists=%s)',
    async (exists) => {
      const tagged = recoveryHarness(exists);
      const plain = recoveryHarness(exists);
      for (const email of VARIANTS.slice(0, 3)) {
        expect(await requestResult(tagged.service, email)).toEqual({
          accepted: true,
        });
        await requestResult(plain.service, 'a@x.test');
      }
      const fourth = await requestResult(tagged.service, 'a@x.test');
      expect(fourth).toEqual(await requestResult(plain.service, 'a@x.test'));
      expect(fourth).toMatchObject({
        status: 429,
        body: { code: ErrorCode.AUTH_CEREMONY_BUDGET_EXHAUSTED },
      });
      expect(tagged.findMany).toHaveBeenCalledTimes(3);
      expect(tagged.send).toHaveBeenCalledTimes(exists ? 3 : 0);
      expect(await requestResult(tagged.service, 'b+1@x.test')).toEqual({
        accepted: true,
      });
    },
  );

  it('existing and unknown recovery accounts remain indistinguishable through refusal', async () => {
    const live = recoveryHarness(true);
    const ghost = recoveryHarness(false);
    const liveResponses = [];
    const ghostResponses = [];
    for (const email of VARIANTS) {
      liveResponses.push(await requestResult(live.service, email));
      ghostResponses.push(await requestResult(ghost.service, email));
    }
    expect(liveResponses).toEqual(ghostResponses);
    expect(liveResponses[3]).toMatchObject({ status: 429 });
    expect(live.issue).toHaveBeenCalledTimes(3);
    expect(ghost.issue).not.toHaveBeenCalled();
  });

  it('rotating source addresses cannot reset the mailbox-wide recovery budget', async () => {
    const t = recoveryHarness(true);
    for (const [i, email] of VARIANTS.slice(0, 3).entries()) {
      await expect(
        t.service.request(email, { ...CTX, source: `198.51.100.${i + 1}` }),
      ).resolves.toEqual({ accepted: true });
    }
    await expect(
      t.service.request('a@x.test', { ...CTX, source: '198.51.100.4' }),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.AUTH_CEREMONY_BUDGET_EXHAUSTED },
    });
    expect(t.send).toHaveBeenCalledTimes(3);
  });

  it('recovery looks up and sends to the tagged mailbox, not the budget mailbox', async () => {
    const t = recoveryHarness(true);
    await t.service.request('A+3@X.TEST', CTX);
    expect(t.findMany).toHaveBeenCalledWith({
      where: {
        email: { equals: 'a+3@x.test', mode: 'insensitive' },
        deleted_at: null,
        status: 'active',
      },
      select: { id: true },
      take: 2,
    });
    expect(t.send).toHaveBeenCalledWith(
      expect.objectContaining({ mailbox: 'a+3@x.test', purpose: 'recovery' }),
    );
  });

  it('all pre-principal email budget builders fold tags to the plain mailbox', () => {
    const req = { ip: CTX.source };
    const hashKey = Buffer.alloc(32, 7);
    const passwordConfig = {
      identifierLimit: 3,
      identifierWindowSeconds: 3600,
      sourceLimit: 500,
      sourceWindowSeconds: 60,
      globalLimit: 5000,
      globalWindowSeconds: 60,
      hashKey,
    };
    const builders: Array<(email: string) => string> = [
      normalizeBudgetIdentifier,
      normaliseIdentifier,
      (email) => identifierBudgetKey('ceremony', email),
      (email) => pairBudgetKey('ceremony', email, req),
      (email) => identifierBudgetKey('login', email),
      (email) => pairBudgetKey('login', email, req),
      unfamiliarBudgetKey,
      (email) => systemEmailRecipientKey(hashKey, email),
      (email) => passkeyBudgetIdentifier({ email }),
      (email) =>
        passwordLoginCharges(passwordConfig, email, CTX.source)[0].subject,
      (email) =>
        passwordLoginCharges(passwordConfig, email, CTX.source)[2].subject,
    ];
    expect(builders.map((build) => VARIANTS.map(build))).toEqual(
      builders.map((build) => VARIANTS.map(() => build('a@x.test'))),
    );
    for (const build of builders) {
      expect(VARIANTS.map(build)).toEqual(
        VARIANTS.map(() => build('a@x.test')),
      );
      expect(build('b@x.test')).not.toEqual(build('a@x.test'));
      expect(build('a@y.test')).not.toEqual(build('a@x.test'));
    }
  });

  it.each([
    [' A+one+two@X.TEST ', 'a@x.test'],
    ['Ａ＋１＠Ｘ.TEST', 'a@x.test'],
    ['a+@x.test', 'a@x.test'],
    ['a@x+tag.test', 'a@x+tag.test'],
    ['a.b+tag@x.test', 'a.b@x.test'],
    ['+254700000001', '+254700000001'],
    ['user+tag', 'user+tag'],
  ])(
    'normalizes only local-part tags for budget input %s',
    (input, expected) => {
      expect(normalizeBudgetIdentifier(input)).toBe(expected);
    },
  );

  it('delivery, challenge ownership and successful-login familiarity retain the tag', () => {
    for (const normalize of [
      normalizeMailbox,
      signupVerificationMailbox,
      onboardingVerificationMailbox,
    ]) {
      expect(normalize('A+3@X.TEST')).toBe('a+3@x.test');
      expect(normalize('a+3@x.test')).not.toBe(normalize('a@x.test'));
    }
    expect(
      familiarMarkerKey('a+3@x.test', { ip: CTX.source }, APPROVED_ENV),
    ).not.toBe(familiarMarkerKey('a@x.test', { ip: CTX.source }, APPROVED_ENV));
  });
});
