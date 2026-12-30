import type { ArgumentsHost } from '@nestjs/common';
import { EventEmitter } from 'events';
import { Pool } from 'pg';
import { Prisma } from '@prisma/client';
import { HttpExceptionFilter } from './http-exception.filter';
import { ResponseInterceptor } from '../interceptors/response.interceptor';
import { of } from 'rxjs';
import { isPoolSaturation, markHandlerStarted } from './pool-saturation.helper';

// SCALE-5 (INV-SCALE-004): a saturated database pool sheds with 503 and
// Retry-After when no effect can have committed, never a 500; an unsafe
// request whose handler had started stays INDETERMINATE (no resend hint).

/** The exact error pg-pool raises when every connection is busy. */
async function realPoolAcquireTimeout(): Promise<Error> {
  class InstantClient extends EventEmitter {
    connect(cb?: (e: Error | null) => void) {
      if (cb) return void cb(null);
      return Promise.resolve();
    }
    query() {
      return Promise.resolve({ rows: [] });
    }
    end() {
      return Promise.resolve();
    }
  }
  const pool = new Pool({
    max: 1,
    connectionTimeoutMillis: 50,
    Client: InstantClient as never,
  });
  const held = await pool.connect();
  try {
    await pool.connect();
    throw new Error('expected an acquire timeout');
  } catch (error) {
    return error as Error;
  } finally {
    held.release();
    await pool.end();
  }
}

function run(
  exception: unknown,
  method: string,
  started = false,
  viaInterceptor = false,
) {
  const headers: Record<string, string> = {};
  const res = {
    headersSent: false,
    setHeader: jest.fn((k: string, v: string) => (headers[k] = v)),
    removeHeader: jest.fn((k: string) => delete headers[k]),
    status: jest.fn().mockReturnThis(),
    json: jest.fn(),
  };
  const req = {
    method,
    path: '/api/v1/attendance/sessions',
    url: '/api/v1/attendance/sessions',
    headers: {},
  };
  if (started && !viaInterceptor) markHandlerStarted(req);
  if (started && viaInterceptor) {
    // The real global interceptor marks the request when the handler starts.
    const ctx = {
      switchToHttp: () => ({ getRequest: () => req, getResponse: () => res }),
    };
    new ResponseInterceptor()
      .intercept(ctx as never, { handle: () => of(null) } as never)
      .subscribe();
  }
  const host = {
    switchToHttp: () => ({ getResponse: () => res, getRequest: () => req }),
  } as unknown as ArgumentsHost;
  new HttpExceptionFilter().catch(exception, host);
  return {
    status: res.status.mock.calls[0][0] as number,
    code: (res.json.mock.calls[0][0] as { error: { code: string } }).error.code,
    headers,
  };
}

describe('SCALE-5 load shedding on pool saturation (INV-SCALE-004)', () => {
  const saved = { ...process.env };
  afterEach(() => {
    process.env = { ...saved };
  });

  it('SCALE-5-detect: recognises the real pg-pool acquire timeout and Prisma P2024', async () => {
    const real = await realPoolAcquireTimeout();
    expect(isPoolSaturation(real)).toBe(true);
    expect(
      isPoolSaturation(
        new Prisma.PrismaClientKnownRequestError('pool', {
          code: 'P2024',
          clientVersion: 'x',
        }),
      ),
    ).toBe(true);
    expect(
      isPoolSaturation(new Error('Connection terminated unexpectedly')),
    ).toBe(false);
  });

  it('SCALE-5-shed-read: a read on a saturated pool answers 503 with Retry-After, never 500', async () => {
    process.env.PG_POOL_ACQUIRE_TIMEOUT_MS = '2500';
    const out = run(await realPoolAcquireTimeout(), 'GET', true);
    expect(out.status).toBe(503);
    expect(out.code).toBe('SERVICE.OVERLOADED');
    expect(out.headers['Retry-After']).toBe('3');
  });

  it('SCALE-5-shed-before-handler: a mutation refused during the guard chain is shed (no effect ran)', async () => {
    const out = run(await realPoolAcquireTimeout(), 'POST', false);
    expect(out.status).toBe(503);
    expect(out.headers['Retry-After']).toBe('5');
  });

  it('SCALE-5-indeterminate: a mutation whose handler started is INDETERMINATE without a resend hint', async () => {
    const out = run(await realPoolAcquireTimeout(), 'POST', true);
    expect(out.status).toBe(409);
    expect(out.code).toBe('IDEMPOTENCY.EFFECT.INDETERMINATE');
    expect(out.headers['Retry-After']).toBeUndefined();
  });

  it('SCALE-5-not-overload: an unrelated server fault still answers 500', () => {
    const out = run(new Error('boom'), 'GET', true);
    expect(out.status).toBe(500);
    expect(out.headers['Retry-After']).toBeUndefined();
  });

  it('SCALE-5-wiring: the global ResponseInterceptor marks the handler start', async () => {
    const out = run(await realPoolAcquireTimeout(), 'POST', true, true);
    expect(out.code).toBe('IDEMPOTENCY.EFFECT.INDETERMINATE');
  });
});
