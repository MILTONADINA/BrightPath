import {
  BadRequestException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { BffRecoveryExchange } from './bff-recovery-exchange.helper';

const origin = 'https://identity.brightpath.example';
const key = 'anon-public-key-for-tests';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

function exchange(transport: jest.Mock) {
  return new BffRecoveryExchange(origin, key, 5000, transport as never);
}

describe('BffRecoveryExchange (provider recovery calls)', () => {
  it('rejects a non-https or malformed provider origin at construction', () => {
    expect(
      () => new BffRecoveryExchange('http://x.example', key, 5000),
    ).toThrow('Invalid BFF provider configuration');
    expect(() => new BffRecoveryExchange('not a url', key, 5000)).toThrow(
      'Invalid BFF provider configuration',
    );
  });

  it('requestRecovery resolves identically for 200 and 400 answers', async () => {
    const transport = jest
      .fn()
      .mockResolvedValueOnce(json(200, {}))
      .mockResolvedValueOnce(json(400, { msg: 'unknown' }));
    await expect(
      exchange(transport).requestRecovery('a@b.example'),
    ).resolves.toBeUndefined();
    await expect(
      exchange(transport).requestRecovery('c@d.example'),
    ).resolves.toBeUndefined();
    const [url, init] = transport.mock.calls[0];
    expect(url).toBe(`${origin}/auth/v1/recover`);
    expect(init).toMatchObject({
      method: 'POST',
      redirect: 'error',
      credentials: 'omit',
      cache: 'no-store',
    });
    expect(init.headers.apikey).toBe(key);
    expect(init.headers.Authorization).toBeUndefined();
    expect(JSON.parse(init.body)).toEqual({ email: 'a@b.example' });
  });

  it('requestRecovery answers identically when the provider outage or network fails', async () => {
    const logged = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    const server = exchange(jest.fn().mockResolvedValue(json(500, {})));
    await expect(
      server.requestRecovery('a@b.example'),
    ).resolves.toBeUndefined();
    const network = exchange(
      jest.fn().mockRejectedValue(new Error('socket hang up')),
    );
    await expect(
      network.requestRecovery('a@b.example'),
    ).resolves.toBeUndefined();
    // Operators see the outage; the address never reaches the log.
    expect(logged).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(logged.mock.calls)).not.toContain('a@b.example');
    logged.mockRestore();
  });

  it('verifyRecovery exchanges a token hash for provider credentials', async () => {
    const transport = jest.fn().mockResolvedValue(
      json(200, {
        token_type: 'bearer',
        access_token: 'acc-1',
        refresh_token: 'ref-1',
      }),
    );
    await expect(exchange(transport).verifyRecovery('hash-1')).resolves.toEqual(
      {
        accessToken: 'acc-1',
        refreshToken: 'ref-1',
      },
    );
    const [url, init] = transport.mock.calls[0];
    expect(url).toBe(`${origin}/auth/v1/verify`);
    expect(JSON.parse(init.body)).toEqual({
      type: 'recovery',
      token_hash: 'hash-1',
    });
  });

  it('verifyRecovery refuses a rejected, replayed or swapped token generically', async () => {
    for (const status of [401, 403, 404, 410, 422]) {
      const transport = jest
        .fn()
        .mockResolvedValue(json(status, { msg: 'secret detail' }));
      const error = await exchange(transport)
        .verifyRecovery('hash-1')
        .catch((e: unknown) => e);
      expect(error).toBeInstanceOf(BadRequestException);
      expect(
        JSON.stringify((error as BadRequestException).getResponse()),
      ).not.toContain('secret detail');
    }
  });

  it('verifyRecovery fails closed on a malformed or oversized success body', async () => {
    const wrongType = jest
      .fn()
      .mockResolvedValue(
        json(200, { token_type: 'mac', access_token: 'a', refresh_token: 'r' }),
      );
    await expect(
      exchange(wrongType).verifyRecovery('h'),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    const huge = new Response('{"a":"' + 'x'.repeat(300 * 1024) + '"}', {
      status: 200,
    });
    await expect(
      exchange(jest.fn().mockResolvedValue(huge)).verifyRecovery('h'),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('updatePassword sends the bearer session and accepts only 200', async () => {
    const transport = jest.fn().mockResolvedValue(json(200, { id: 'u' }));
    await expect(
      exchange(transport).updatePassword('acc-1', 'new-pass'),
    ).resolves.toBeUndefined();
    const [url, init] = transport.mock.calls[0];
    expect(url).toBe(`${origin}/auth/v1/user`);
    expect(init.method).toBe('PUT');
    expect(init.headers.Authorization).toBe('Bearer acc-1');
    expect(JSON.parse(init.body)).toEqual({ password: 'new-pass' });

    const refused = exchange(jest.fn().mockResolvedValue(json(422, {})));
    await expect(
      refused.updatePassword('acc-1', 'weak'),
    ).rejects.toBeInstanceOf(BadRequestException);
    const down = exchange(jest.fn().mockResolvedValue(json(503, {})));
    await expect(down.updatePassword('acc-1', 'x')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('signOutGlobal ends all provider sessions and fails closed otherwise', async () => {
    const transport = jest
      .fn()
      .mockResolvedValue(new Response(null, { status: 204 }));
    await expect(
      exchange(transport).signOutGlobal('acc-1'),
    ).resolves.toBeUndefined();
    const [url, init] = transport.mock.calls[0];
    expect(url).toBe(`${origin}/auth/v1/logout?scope=global`);
    expect(init.headers.Authorization).toBe('Bearer acc-1');
    const broken = exchange(jest.fn().mockResolvedValue(json(500, {})));
    await expect(broken.signOutGlobal('acc-1')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
