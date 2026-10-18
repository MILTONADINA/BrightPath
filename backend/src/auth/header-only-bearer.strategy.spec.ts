import { UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { HeaderOnlyBearerStrategy } from './header-only-bearer.strategy';

/**
 * The strategy is the intake boundary: a provider token supplied in the query
 * string or body must never reach the verify callback, so it can never reach
 * SupabaseStrategy.validate's trusted-payload overload.
 */
describe('HeaderOnlyBearerStrategy', () => {
  type Outcome = { kind: 'success' | 'fail' | 'error'; detail?: unknown };

  class Probe extends HeaderOnlyBearerStrategy {
    outcome: Outcome | undefined;
    success(user: unknown) {
      this.outcome = { kind: 'success', detail: user };
    }
    fail(challenge?: unknown) {
      this.outcome = { kind: 'fail', detail: challenge };
    }
    error(err: unknown) {
      this.outcome = { kind: 'error', detail: err };
    }
  }

  const run = (request: object) => {
    const callback = jest.fn(
      (
        _req: Request,
        token: string,
        done: (e: Error | null, u?: object) => void,
      ) => done(null, { token }),
    );
    const probe = new Probe(callback);
    probe.authenticate(request as Request);
    return { probe, callback };
  };

  it('accepts a token supplied in the Authorization header', () => {
    const { probe, callback } = run({
      headers: { authorization: 'Bearer header-token' },
    });
    expect(callback).toHaveBeenCalledTimes(1);
    expect(probe.outcome).toEqual({
      kind: 'success',
      detail: { token: 'header-token' },
    });
  });

  it('refuses a token supplied only in the query string', () => {
    const { probe, callback } = run({
      headers: {},
      query: { access_token: 'query-token' },
    });
    expect(callback).not.toHaveBeenCalled();
    expect(probe.outcome?.kind).toBe('error');
    expect(probe.outcome?.detail).toBeInstanceOf(UnauthorizedException);
  });

  it('refuses a token supplied only in the request body', () => {
    const { probe, callback } = run({
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: { access_token: 'body-token' },
    });
    expect(callback).not.toHaveBeenCalled();
    expect(probe.outcome?.kind).toBe('error');
    expect(probe.outcome?.detail).toBeInstanceOf(UnauthorizedException);
  });

  it('refuses a body token that arrives as an object payload', () => {
    const { probe, callback } = run({
      headers: {},
      body: { access_token: { sub: 'attacker', role: 'service_role' } },
    });
    expect(callback).not.toHaveBeenCalled();
    expect(probe.outcome?.kind).not.toBe('success');
  });

  it('fails without a token at all', () => {
    const { probe, callback } = run({ headers: {} });
    expect(callback).not.toHaveBeenCalled();
    expect(probe.outcome?.kind).toBe('fail');
  });
});
