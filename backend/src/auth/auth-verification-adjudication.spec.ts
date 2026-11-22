import { AuthVerificationService } from './auth-verification.service';
import { hashOnboardingOtpCode } from '../onboarding/onboarding-otp-code.helper';
import { SystemEmailCodeCustody } from '../communication/email/system-email/system-email-code-custody.helper';

// INV-SEC-062: codes are stored as an HMAC under ENCRYPTION_KEY.
process.env.ENCRYPTION_KEY = 'auth-verification-adjudication-key';

/**
 * Convergence adjudication repro (module auth). The fake verification_codes
 * table evaluates the real where clause (id, identifier, verified, expires_at)
 * and the rate limiter counts per key the way RateLimitService does.
 */

const EMAIL = 'victim@example.test';
const IDENT = 'email-verify:victim@example.test';
const FUTURE = new Date(Date.now() + 5 * 60 * 1000);

type Row = {
  id: string;
  identifier: string;
  code: string;
  verified: boolean;
  expires_at: Date;
  created_at: Date;
};

function fakeDb(rows: Row[]) {
  let seq = rows.length;
  const matches = (r: Row, where: Record<string, unknown>) =>
    Object.entries(where).every(([k, v]) => {
      if (k === 'expires_at') {
        return r.expires_at > (v as { gt: Date }).gt;
      }
      return (r as unknown as Record<string, unknown>)[k] === v;
    });
  return {
    verification_codes: {
      findFirst: jest.fn(
        async ({
          where,
          orderBy,
        }: {
          where: Record<string, unknown>;
          orderBy?: { created_at?: 'asc' | 'desc' };
        }) => {
          const hits = rows.filter((r) => matches(r, where));
          if (orderBy?.created_at === 'desc') {
            hits.sort(
              (a, b) => b.created_at.getTime() - a.created_at.getTime(),
            );
          }
          return hits[0] ?? null;
        },
      ),
      create: jest.fn(
        async ({
          data,
        }: {
          data: Omit<Row, 'id' | 'verified' | 'created_at'>;
        }) => {
          const row: Row = {
            // Real challenge ids are UUIDs: they anchor the system email effect.
            id: `c0de0000-0000-4000-8000-${String(++seq).padStart(12, '0')}`,
            verified: false,
            created_at: new Date(),
            ...data,
          };
          rows.push(row);
          return { id: row.id };
        },
      ),
      update: jest.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Partial<Row>;
        }) => {
          const r = rows.find((x) => x.id === where.id);
          if (r) Object.assign(r, data);
          return r ?? null;
        },
      ),
    },
  };
}

function countingRateLimit() {
  const hits = new Map<string, number>();
  return {
    check: jest.fn(async (key: string, max: number) => {
      const n = (hits.get(key) ?? 0) + 1;
      hits.set(key, n);
      return { allowed: n <= max, remaining: Math.max(0, max - n) };
    }),
  };
}

const email = { sendEmail: jest.fn(async () => ({ success: true })) };
const custody = new SystemEmailCodeCustody();

function row(over: Partial<Row>): Row {
  return {
    id: 'c1',
    identifier: IDENT,
    code: hashOnboardingOtpCode('123456'),
    verified: false,
    expires_at: FUTURE,
    created_at: new Date(),
    ...over,
  };
}

describe('adjudication: email verification brute-force budget (INV-SEC-014)', () => {
  it('a verified challenge does not allow unlimited guessing of its code', async () => {
    const db = fakeDb([row({ id: 'victim-challenge', verified: true })]);
    const svc = new AuthVerificationService(
      db as never,
      countingRateLimit() as never,
      email as never,
      custody,
    );
    for (let i = 0; i < 5; i++) {
      await svc.verify(EMAIL, '000000', 'victim-challenge');
    }
    // Budget of 5 is spent: even the correct code must not succeed now.
    const res = await svc.verify(EMAIL, '123456', 'victim-challenge');
    expect(res.success).toBe(false);
  });

  it('fresh challenges for one email share a single guess budget', async () => {
    const db = fakeDb([
      row({ id: 'c-a', code: hashOnboardingOtpCode('111111') }),
      row({ id: 'c-b', code: hashOnboardingOtpCode('222222') }),
    ]);
    const svc = new AuthVerificationService(
      db as never,
      countingRateLimit() as never,
      email as never,
      custody,
    );
    // Five wrong guesses exhaust challenge A's own budget.
    for (let i = 0; i < 5; i++) {
      await svc.verify(EMAIL, '000000', 'c-a');
    }
    // Challenge B for the same address must not reopen a fresh budget.
    const res = await svc.verify(EMAIL, '000000', 'c-b');
    expect(res.error).toBe('max_attempts_exceeded');
  });

  it('resend cannot be re-sent every call by reusing a stale challenge id', async () => {
    const stale = row({
      id: 'c-first',
      created_at: new Date(Date.now() - 2 * 60 * 1000),
    });
    const db = fakeDb([stale]);
    const svc = new AuthVerificationService(
      db as never,
      countingRateLimit() as never,
      email as never,
      custody,
    );
    const first = await svc.resend(EMAIL, 'c-first');
    expect(first.success).toBe(true);
    // A code was just emailed; the 60s cooldown must refuse an immediate repeat.
    const second = await svc.resend(EMAIL, 'c-first');
    expect(second.success).toBe(false);
    expect(second.error).toBe('rate_limited');
  });
});
