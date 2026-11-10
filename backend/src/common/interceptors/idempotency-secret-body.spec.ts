import { createHash } from 'crypto';
import { CallHandler, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { lastValueFrom, of } from 'rxjs';
import { PrismaService } from '../../prisma/prisma.service';
import { idempotencyFingerprint } from '../idempotency-fingerprint.helper';
import { SecretIdempotencyBody } from '../secret-idempotency-body.decorator';
import { IdempotencyInterceptor } from './idempotency.interceptor';

/**
 * INV-SEC: a ceremony body that carries a password, invitation token or TOTP
 * code must not leave an unsalted, unkeyed SHA-256 of that body in
 * idempotency_keys for 24h. The digest for such routes is keyed by the server
 * secret, so a database reader cannot brute-force the secret offline.
 */

const PASSWORD = 'Correct-Horse-9';
const CODE = '123456';
const KEY = 'a'.repeat(40);

class SecretRoute {
  @SecretIdempotencyBody()
  complete() {
    return undefined;
  }

  plain() {
    return undefined;
  }
}

function run(
  interceptor: IdempotencyInterceptor,
  handlerName: 'complete' | 'plain',
  body: unknown,
) {
  const req = {
    method: 'POST',
    path: '/auth/setup/complete',
    url: '/auth/setup/complete',
    headers: { 'idempotency-key': KEY },
    body,
    query: {},
    params: {},
  };
  const context = {
    switchToHttp: () => ({ getRequest: () => req }),
    getHandler: () => SecretRoute.prototype[handlerName],
    getClass: () => SecretRoute,
  } as unknown as ExecutionContext;
  const next = { handle: () => of(undefined) } as CallHandler;
  return lastValueFrom(interceptor.intercept(context, next), {
    defaultValue: undefined,
  });
}

describe('IdempotencyInterceptor secret-bearing ceremony bodies', () => {
  const create = jest.fn();
  const update = jest.fn();
  const prisma = {
    idempotency_keys: {
      create,
      update,
      findFirst: jest.fn(),
      updateMany: jest.fn(),
    },
  } as unknown as PrismaService;
  let savedKey: string | undefined;

  beforeEach(() => {
    savedKey = process.env.ENCRYPTION_KEY;
    process.env.ENCRYPTION_KEY = 'k'.repeat(48);
    create.mockReset().mockResolvedValue({});
    update.mockReset().mockResolvedValue({});
  });

  afterEach(() => {
    if (savedKey === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = savedKey;
  });

  const storedFingerprint = (): string =>
    (
      create.mock.calls[0][0] as {
        data: { response: { requestFingerprint: string } };
      }
    ).data.response.requestFingerprint;

  const storedRowText = (): string =>
    JSON.stringify(create.mock.calls[0][0]) +
    JSON.stringify(update.mock.calls[0]?.[0] ?? null);

  it('persists no hash derivable from the password or code', async () => {
    const interceptor = new IdempotencyInterceptor(prisma, new Reflector());
    await run(interceptor, 'complete', {
      invitationToken: 'invite-token-value',
      password: PASSWORD,
    });
    const bare = idempotencyFingerprint('brightpath-idempotency-request-v2', {
      body: { invitationToken: 'invite-token-value', password: PASSWORD },
      query: {},
      params: {},
    });
    expect(storedFingerprint()).not.toBe(bare);
    expect(storedFingerprint()).not.toBe(
      createHash('sha256').update(PASSWORD).digest('hex'),
    );
    expect(storedFingerprint()).not.toBe(
      createHash('sha256').update(CODE).digest('hex'),
    );
    expect(storedRowText()).not.toContain(PASSWORD);
    expect(storedRowText()).not.toContain('invite-token-value');
  });

  it('keeps content binding: a different password yields a different digest', async () => {
    const interceptor = new IdempotencyInterceptor(prisma, new Reflector());
    await run(interceptor, 'complete', {
      invitationToken: 't-1',
      password: PASSWORD,
    });
    const first = storedFingerprint();
    create.mockClear();
    await run(interceptor, 'complete', {
      invitationToken: 't-1',
      password: 'Another-Horse-7',
    });
    expect(storedFingerprint()).not.toBe(first);
  });

  it('is deterministic for an identical body, so genuine retries still match', async () => {
    const interceptor = new IdempotencyInterceptor(prisma, new Reflector());
    const body = { invitationToken: 't-1', password: PASSWORD };
    await run(interceptor, 'complete', body);
    const first = storedFingerprint();
    create.mockClear();
    await run(interceptor, 'complete', body);
    expect(storedFingerprint()).toBe(first);
  });

  it('a route without the decorator keeps the unkeyed digest unchanged', async () => {
    const interceptor = new IdempotencyInterceptor(prisma, new Reflector());
    const body = { code: CODE };
    await run(interceptor, 'plain', body);
    expect(storedFingerprint()).toBe(
      idempotencyFingerprint('brightpath-idempotency-request-v2', {
        body,
        query: {},
        params: {},
      }),
    );
  });

  it('fails closed when the server secret is unavailable', async () => {
    delete process.env.ENCRYPTION_KEY;
    const interceptor = new IdempotencyInterceptor(prisma, new Reflector());
    await expect(
      run(interceptor, 'complete', { password: PASSWORD }),
    ).rejects.toMatchObject({ status: 503 });
    expect(create).not.toHaveBeenCalled();
  });
});
