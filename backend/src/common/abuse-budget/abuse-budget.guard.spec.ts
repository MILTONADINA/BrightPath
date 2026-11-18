import { ErrorCode } from '../errors/error-codes';
import { ABUSE_BUDGET_CONFIG } from './abuse-budget.config';
import {
  budgetRequestFromHttp,
  retryAfterSeconds,
} from './abuse-budget-key.helper';
import { budgetGuardHarness, BUDGET_NOW } from './abuse-budget.spec-helper';
import {
  AUTH_LOGIN_BUDGET,
  PROVIDER_TEST_BUDGET,
  SEARCH_QUERY_BUDGET,
} from './abuse-budget-routes.helper';

const LOGIN = AUTH_LOGIN_BUDGET;
const PROVIDER_TEST = PROVIDER_TEST_BUDGET;
const SEARCH = SEARCH_QUERY_BUDGET;
const TENANT_A = '00000000-0000-4000-8000-00000000000a';
const TENANT_B = '00000000-0000-4000-8000-00000000000b';
const EXCEEDED = ErrorCode.ABUSE_BUDGET_EXCEEDED;

describe('FR-006 layered budget key derived server-side', () => {
  it('FR-006 composes origin, principal, tenant, operation and an opaque target from the verified request only', () => {
    const request = budgetRequestFromHttp(
      {
        ip: '198.51.100.7',
        body: { email: 'Victim@School.test', tenant_id: 'forged' },
        user: { sub: 'u1', tenant_id: TENANT_A },
      },
      LOGIN,
    );
    expect(request).toMatchObject({
      operation: 'auth.login',
      origin: '198.51.100.7',
      principalId: 'u1',
      tenantId: TENANT_A,
    });
    expect(request.targetIdentifier).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(request)).not.toMatch(/victim|school\.test|forged/i);
    const sameCase = budgetRequestFromHttp(
      { ip: 'x', body: { email: '  victim@school.TEST ' } },
      LOGIN,
    );
    expect(sameCase.targetIdentifier).toBe(request.targetIdentifier);
  });

  it('FR-006 a tenant-scoped target never collides across tenants', () => {
    const a = budgetRequestFromHttp(
      {
        params: { type: 'email' },
        body: { provider: 'resend' },
        user: { sub: 'u', tenant_id: TENANT_A },
      },
      PROVIDER_TEST,
    );
    const b = budgetRequestFromHttp(
      {
        params: { type: 'email' },
        body: { provider: 'resend' },
        user: { sub: 'u', tenant_id: TENANT_B },
      },
      PROVIDER_TEST,
    );
    expect(a.targetIdentifier).not.toBe(b.targetIdentifier);
  });

  it('FR-006 a denial is a non-revealing 429 code with Retry-After and nothing stored in clear', async () => {
    const { attempt, store } = budgetGuardHarness();
    let last = { outcome: 'ok', headers: {} as Record<string, string> };
    for (let i = 0; i < 12; i += 1) {
      last = await attempt(LOGIN, {
        ip: '203.0.113.9',
        body: { email: 'victim@school.test' },
      });
    }
    expect(last.outcome).toBe(EXCEEDED);
    expect(Number(last.headers['Retry-After'])).toBe(
      retryAfterSeconds(ABUSE_BUDGET_CONFIG, 'auth.login', BUDGET_NOW),
    );
    expect(Number(last.headers['Retry-After'])).toBeGreaterThan(0);
    const keys = [...store.rows().keys()].join(' ');
    expect(keys).not.toMatch(/203\.0\.113|victim|school/);
  });

  it('FR-006 a route bound without an operation is denied by default', async () => {
    const { attempt } = budgetGuardHarness();
    expect(
      (await attempt({ operation: '' }, { ip: '198.51.100.1' })).outcome,
    ).toBe(EXCEEDED);
  });

  it('FR-006 search is metered per principal and tenant, never per shared origin', async () => {
    const { attempt } = budgetGuardHarness();
    const outcomes: string[] = [];
    for (let u = 0; u < 200; u += 1) {
      outcomes.push(
        (
          await attempt(SEARCH, {
            ip: '198.51.100.20',
            user: { sub: `staff-${u}`, tenant_id: TENANT_A },
          })
        ).outcome,
      );
    }
    expect(outcomes.every((o) => o === 'ok')).toBe(true);
  });
});

describe('FR-007 no shared-NAT or victim lockout', () => {
  it('FR-007 an attacker naming a victim exhausts only its own (address, identifier) pair', async () => {
    const { attempt } = budgetGuardHarness();
    const limit = ABUSE_BUDGET_CONFIG.operations['auth.login'].limits
      .origin_target!;
    const attacker: string[] = [];
    for (let i = 0; i < limit * 5; i += 1) {
      attacker.push(
        (
          await attempt(LOGIN, {
            ip: '198.51.100.50',
            body: { email: 'victim@school.test' },
          })
        ).outcome,
      );
    }
    expect(attacker.filter((o) => o === 'ok')).toHaveLength(limit);
    expect(
      (
        await attempt(LOGIN, {
          ip: '192.0.2.77',
          body: { email: 'victim@school.test' },
        })
      ).outcome,
    ).toBe('ok');
    expect(
      (
        await attempt(LOGIN, {
          ip: '198.51.100.50',
          body: { email: 'colleague@school.test' },
        })
      ).outcome,
    ).toBe('ok');
  });

  it('FR-007 denied attempts charge no origin budget, so the shared address is never consumed by them', async () => {
    const { attempt, store } = budgetGuardHarness();
    for (let i = 0; i < 200; i += 1) {
      await attempt(LOGIN, {
        ip: '198.51.100.51',
        body: { email: 'victim@school.test' },
      });
    }
    const total = [...store.rows().values()].reduce((a, b) => a + b, 0);
    const pairLimit = ABUSE_BUDGET_CONFIG.operations['auth.login'].limits
      .origin_target!;
    // Only the admitted attempts were charged: origin + pair, once each.
    expect(total).toBe(pairLimit * 2);
  });

  it('FR-007 provider-test amplification is bounded per target and per operation', async () => {
    const { attempt } = budgetGuardHarness();
    const op = ABUSE_BUDGET_CONFIG.operations['integrations.provider-test'];
    const admin = { sub: 'admin-1', tenant_id: TENANT_A };
    const probes: string[] = [];
    for (let i = 0; i < op.limits.target! + 3; i += 1) {
      probes.push(
        (
          await attempt(PROVIDER_TEST, {
            params: { type: 'email' },
            body: { provider: 'resend' },
            user: admin,
          })
        ).outcome,
      );
    }
    expect(probes.filter((o) => o === 'ok')).toHaveLength(op.limits.target!);
    expect(
      (
        await attempt(PROVIDER_TEST, {
          params: { type: 'email' },
          body: { provider: 'resend' },
          user: { sub: 'admin-2', tenant_id: TENANT_B },
        })
      ).outcome,
    ).toBe('ok');
    const perOperation: string[] = [];
    for (let i = 0; i < op.limits.principal! + 5; i += 1) {
      perOperation.push(
        (
          await attempt(PROVIDER_TEST, {
            params: { type: `t${i}` },
            body: { provider: 'p' },
            user: { sub: 'admin-3', tenant_id: TENANT_B },
          })
        ).outcome,
      );
    }
    expect(perOperation.filter((o) => o === 'ok').length).toBeLessThanOrEqual(
      op.limits.principal!,
    );
  });
});

describe('US-55.2 200 users behind one address and a victim-naming attacker', () => {
  it('US-55.2 200 users behind one address succeed while a victim-naming attacker is limited alone', async () => {
    const { attempt } = budgetGuardHarness();
    const nat = '198.51.100.100';
    for (let i = 0; i < 500; i += 1) {
      await attempt(LOGIN, { ip: nat, body: { email: 'victim@school.test' } });
    }
    let ok = 0;
    for (let u = 0; u < 200; u += 1) {
      for (let tries = 0; tries < 3; tries += 1) {
        const r = await attempt(LOGIN, {
          ip: nat,
          body: { email: `user-${u}@school.test` },
        });
        if (r.outcome === 'ok') ok += 1;
      }
    }
    expect(ok).toBe(600);
    expect(
      (await attempt(LOGIN, { ip: nat, body: { email: 'victim@school.test' } }))
        .outcome,
    ).toBe(EXCEEDED);
    expect(
      (
        await attempt(LOGIN, {
          ip: '192.0.2.10',
          body: { email: 'victim@school.test' },
        })
      ).outcome,
    ).toBe('ok');
  });

  it('US-55.2 authenticated staff behind the same address keep searching while amplification stays bounded', async () => {
    const { attempt } = budgetGuardHarness();
    let searches = 0;
    for (let u = 0; u < 200; u += 1) {
      const r = await attempt(SEARCH, {
        ip: '198.51.100.101',
        user: { sub: `teacher-${u}`, tenant_id: TENANT_A },
      });
      if (r.outcome === 'ok') searches += 1;
    }
    let probes = 0;
    for (let i = 0; i < 50; i += 1) {
      const r = await attempt(PROVIDER_TEST, {
        ip: '198.51.100.101',
        params: { type: 'email' },
        body: { provider: 'resend' },
        user: { sub: `admin-${i % 3}`, tenant_id: TENANT_A },
      });
      if (r.outcome === 'ok') probes += 1;
    }
    expect(searches).toBe(200);
    expect(probes).toBeLessThanOrEqual(
      ABUSE_BUDGET_CONFIG.operations['integrations.provider-test'].limits
        .target!,
    );
  });
});
