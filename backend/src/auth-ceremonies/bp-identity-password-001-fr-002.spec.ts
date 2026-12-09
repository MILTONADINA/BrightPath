import { ErrorCode } from '../common/errors/error-codes';
import { BffLoginDto } from '../auth/dto/bff-web-session.dto';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { SECRET_CANARY } from './auth-ceremonies.fixtures.spec-helper';
import {
  outcome,
  PASSWORD_BUDGET_ENV,
  passwordLoginHarness,
} from './password-login.fixtures.spec-helper';

// FR-002 / BP-IDENTITY-PASSWORD-001 through the real BffSessionLifecycle and
// PasswordLoginBudget; only the provider, database and budget table are faked.

const IP = '10.0.0.1';

describe('BP-IDENTITY-PASSWORD-001 FR-002', () => {
  it('BP-IDENTITY-PASSWORD-001 FR-002: unknown, disabled, credential-less and wrong-password subjects get one identical 401', async () => {
    const h = passwordLoginHarness();
    const seen = new Set<string>();
    for (const [email, pw] of [
      ['unknown@school.example', 'x'],
      ['disabled@school.example', 'x'],
      ['nocred@school.example', 'x'],
      ['staff@school.example', 'wrong'],
    ]) {
      const r = await outcome(h.signIn(email, pw, IP));
      expect(r.status).toBe(401);
      seen.add(JSON.stringify(r));
    }
    expect(seen.size).toBe(1);
  });

  it('BP-IDENTITY-PASSWORD-001 FR-002: a victim identifier is bounded but cannot lock another identifier out', async () => {
    const h = passwordLoginHarness();
    const statuses: number[] = [];
    // CTO-LOGIN-BUDGET-001 (changed expectation): the strict budget is per
    // (identifier, source address), so the attacker's own address is refused.
    for (let i = 0; i < 7; i++) {
      statuses.push(
        (
          await outcome(
            h.signIn('staff@school.example', `bad${i}`, '203.0.113.7'),
          )
        ).status,
      );
    }
    expect(statuses.slice(0, 5)).toEqual([401, 401, 401, 401, 401]);
    expect(statuses.slice(5)).toEqual([429, 429]);
    // The owner of the named account, from another address, is not refused.
    expect(
      (await outcome(h.signIn('staff@school.example', 'x', '198.51.100.50')))
        .status,
    ).toBe(401);
    const other = (await h
      .signIn('disabled@school.example', 'x', '198.51.100.9')
      .catch((e) => e)) as {
      getStatus: () => number;
    };
    expect(other.getStatus()).toBe(401);
    const school = (await h
      .signIn('nocred@school.example', 'x', '198.51.100.8')
      .catch((e) => e)) as {
      getStatus: () => number;
    };
    expect(school.getStatus()).toBe(401);
  });

  it('BP-IDENTITY-PASSWORD-001 FR-002: a distributed attack hits the durable global budget across instances although every identifier and source is fresh', async () => {
    const h = passwordLoginHarness({
      ...PASSWORD_BUDGET_ENV,
      AUTH_PASSWORD_LOGIN_GLOBAL_LIMIT: '3',
      // INV-SEC-123: one source's rate must stay below the global rate.
      AUTH_PASSWORD_LOGIN_SOURCE_LIMIT: '2',
    });
    const results: number[] = [];
    for (let i = 0; i < 5; i++) {
      results.push(
        (
          await outcome(
            h.signIn(
              `user${i}@school.example`,
              'x',
              `192.0.2.${i}`,
              (i % 2) as 0 | 1,
            ),
          )
        ).status,
      );
    }
    expect(results).toEqual([401, 401, 401, 429, 429]);
    const r = await outcome(h.signIn('x@school.example', 'x', '192.0.2.99'));
    expect((r.body as { code: string }).code).toBe(
      ErrorCode.AUTH_CEREMONY_BUDGET_EXHAUSTED,
    );
  });

  it('BP-IDENTITY-PASSWORD-001 FR-002: the password never reaches session writes and the success result carries no provider token', async () => {
    const h = passwordLoginHarness();
    h.provider.setPassword('staff@school.example', SECRET_CANARY);
    const r = (await h.signIn(
      'staff@school.example',
      SECRET_CANARY,
      IP,
    )) as Record<string, unknown>;
    expect(r.handle).toBe('opaque-handle');
    expect(JSON.stringify(h.writes)).not.toContain(SECRET_CANARY);
    expect(JSON.stringify(r)).not.toContain('refresh:');
    expect(JSON.stringify(r.principal)).not.toContain('access:');
  });

  it('BP-IDENTITY-PASSWORD-001 FR-002: paste, Unicode and long passwords reach the provider unmodified', async () => {
    const h = passwordLoginHarness();
    for (const password of [
      ' padded paste\t',
      SECRET_CANARY,
      'é'.repeat(500),
      'a'.repeat(1024),
    ]) {
      const dto = plainToInstance(BffLoginDto, {
        email: 'staff@school.example',
        password,
      });
      expect(await validate(dto)).toHaveLength(0);
      h.provider.setPassword('staff@school.example', password);
      await h
        .signIn('staff@school.example', dto.password, IP, 0)
        .catch(() => undefined);
      expect(h.provider.calls[h.provider.calls.length - 1].password).toBe(
        password,
      );
    }
  });
});
