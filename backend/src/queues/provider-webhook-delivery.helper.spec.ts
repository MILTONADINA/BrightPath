import { EventEmitter } from 'node:events';
import { promises as dns } from 'node:dns';
import { request as httpsRequest } from 'node:https';
import { vetResolvedAddresses } from '../common/graph-provider-webhook-delivery-policy-helper';
import {
  pinnedHttpsPost,
  pinnedLookup,
  redactedDestination,
  resolveAndVet,
  systemWebhookResolver,
  WEBHOOK_ATTEMPT_TIMEOUT_MS,
} from './provider-webhook-delivery.helper';

jest.mock('node:https', () => ({ request: jest.fn() }));
jest.mock('../common/graph-provider-webhook-delivery-policy-helper', () => ({
  vetResolvedAddresses: jest.fn(),
}));

const vet = vetResolvedAddresses as jest.Mock;
const req = httpsRequest as unknown as jest.Mock;

describe('resolveAndVet', () => {
  beforeEach(() => jest.resetAllMocks());

  it('denies malformed URLs without resolving', async () => {
    const resolver = jest.fn();
    await expect(resolveAndVet('not a url', resolver, false)).resolves.toEqual({
      allow: false,
      reason: 'malformed',
    });
    expect(resolver).not.toHaveBeenCalled();
  });

  it('resolves the bare hostname (IPv6 brackets stripped) and vets the answers', async () => {
    const answers = [{ address: '::1', family: 6 }];
    const resolver = jest.fn().mockResolvedValue(answers);
    vet.mockReturnValue({ allow: true });
    await expect(
      resolveAndVet('https://[::1]:8443/hook', resolver, true),
    ).resolves.toEqual({ allow: true });
    expect(resolver).toHaveBeenCalledWith('::1');
    expect(vet).toHaveBeenCalledWith('https://[::1]:8443/hook', answers, true);
  });

  it('treats a resolver failure as an empty answer set', async () => {
    const resolver = jest.fn().mockRejectedValue(new Error('ENOTFOUND'));
    vet.mockReturnValue({ allow: false, reason: 'unresolvable' });
    await expect(
      resolveAndVet('https://example.com/h', resolver, false),
    ).resolves.toEqual({
      allow: false,
      reason: 'unresolvable',
    });
    expect(vet).toHaveBeenCalledWith('https://example.com/h', [], false);
  });

  it('systemWebhookResolver asks dns for all verbatim answers', async () => {
    const spy = jest
      .spyOn(dns, 'lookup')
      .mockResolvedValue([{ address: '1.1.1.1', family: 4 }] as never);
    await expect(systemWebhookResolver('example.com')).resolves.toEqual([
      { address: '1.1.1.1', family: 4 },
    ]);
    expect(spy).toHaveBeenCalledWith('example.com', {
      all: true,
      verbatim: true,
    });
    spy.mockRestore();
  });
});

describe('pinnedLookup', () => {
  it('answers only the vetted address, in all-mode and single mode', () => {
    const lookup = pinnedLookup('203.0.113.9', 4) as unknown as (
      ...a: unknown[]
    ) => void;
    const all = jest.fn();
    lookup('evil.example', { all: true }, all);
    expect(all).toHaveBeenCalledWith(null, [
      { address: '203.0.113.9', family: 4 },
    ]);
    const single = jest.fn();
    lookup('evil.example', {}, single);
    expect(single).toHaveBeenCalledWith(null, '203.0.113.9', 4);
    const fnForm = jest.fn();
    lookup('evil.example', fnForm);
    expect(fnForm).toHaveBeenCalledWith(null, '203.0.113.9', 4);
  });
});

describe('redactedDestination', () => {
  it('keeps host and port only', () => {
    expect(
      redactedDestination('https://hooks.example.com:8443/secret/path?token=1'),
    ).toBe('hooks.example.com:8443');
    expect(redactedDestination('::bad')).toBe('invalid');
  });
});

describe('pinnedHttpsPost', () => {
  class FakeReq extends EventEmitter {
    end = jest.fn();
    destroy = jest.fn();
  }
  let fake: FakeReq;
  let onResponse: (
    res: EventEmitter & {
      statusCode?: number;
      resume: jest.Mock;
      setEncoding: jest.Mock;
    },
  ) => void;
  let options: Record<string, unknown>;
  const input = (extra: object = {}) => ({
    url: new URL('https://hooks.example.com/path?q=1'),
    vettedAddress: '203.0.113.9',
    family: 4 as const,
    headers: { 'x-sig': 's' },
    body: 'héllo',
    timeoutMs: WEBHOOK_ATTEMPT_TIMEOUT_MS,
    ...extra,
  });
  const response = (statusCode?: number) =>
    Object.assign(new EventEmitter(), {
      statusCode,
      resume: jest.fn(),
      setEncoding: jest.fn(),
    });

  beforeEach(() => {
    fake = new FakeReq();
    req.mockReset();
    req.mockImplementation(
      (o: Record<string, unknown>, cb: typeof onResponse) => {
        options = o;
        onResponse = cb;
        return fake;
      },
    );
  });

  it('posts to the pinned address with SNI, content-length and no body capture', async () => {
    const p = pinnedHttpsPost(input());
    const res = response(204);
    onResponse(res);
    await expect(p).resolves.toEqual({ kind: 'response', status: 204 });
    expect(res.resume).toHaveBeenCalled();
    expect(options).toMatchObject({
      method: 'POST',
      hostname: 'hooks.example.com',
      port: 443,
      path: '/path?q=1',
      servername: 'hooks.example.com',
      timeout: 5000,
      headers: {
        'x-sig': 's',
        'content-length': String(Buffer.byteLength('héllo')),
      },
    });
    expect(fake.end).toHaveBeenCalledWith('héllo');
    const lookup = options.lookup as (...a: unknown[]) => void;
    const cb = jest.fn();
    lookup('anything', {}, cb);
    expect(cb).toHaveBeenCalledWith(null, '203.0.113.9', 4);
  });

  it('uses an explicit port and status 0 when absent', async () => {
    const p = pinnedHttpsPost(
      input({ url: new URL('https://h.example:9443/x') }),
    );
    onResponse(response(undefined));
    await expect(p).resolves.toEqual({ kind: 'response', status: 0 });
    expect(options.port).toBe('9443');
  });

  it('captures a bounded response prefix when asked', async () => {
    const p = pinnedHttpsPost(input({ captureBodyBytes: 5 }));
    const res = response(200);
    onResponse(res);
    res.emit('data', 'abc');
    res.emit('data', 'defgh');
    res.emit('data', 'ignored');
    res.emit('end');
    await expect(p).resolves.toEqual({
      kind: 'response',
      status: 200,
      body: 'abcde',
    });
    expect(res.setEncoding).toHaveBeenCalledWith('utf8');
  });

  it('maps a response stream error to a connection error', async () => {
    const p = pinnedHttpsPost(input({ captureBodyBytes: 5 }));
    const res = response(200);
    onResponse(res);
    res.emit('error', new Error('reset'));
    await expect(p).resolves.toEqual({ kind: 'connection_error' });
  });

  it('maps a timeout to timeout and destroys the request; later events are ignored', async () => {
    const p = pinnedHttpsPost(input());
    fake.emit('timeout');
    fake.emit('error', new Error('socket hang up'));
    await expect(p).resolves.toEqual({ kind: 'timeout' });
    expect(fake.destroy).toHaveBeenCalled();
  });

  it('maps a request error to a connection error', async () => {
    const p = pinnedHttpsPost(input());
    fake.emit('error', new Error('ECONNRESET'));
    await expect(p).resolves.toEqual({ kind: 'connection_error' });
  });
});
