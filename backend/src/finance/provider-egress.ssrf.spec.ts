import axios from 'axios';
import { EventEmitter } from 'node:events';
import * as dnsModule from 'node:dns';
import { request as httpsRequest, type RequestOptions } from 'node:https';
import {
  raiseMomoRequestToPay,
  type MomoRequestToPayArgs,
} from './momo-request-to-pay.helper';
import {
  queryAirtelWithConfig,
  queryMtnWithConfig,
} from './payment-provider-query-http.helper';

/**
 * INV-SEC-081 regression: a tenant-configured payment-gateway `collection_url`
 * is a server-side egress target. A hostname that resolves into a private
 * range, or a provider answer that redirects (e.g. to the metadata service),
 * must be refused before/instead of reaching the internal destination.
 */
jest.mock('axios');
jest.mock('node:https', () => ({
  ...jest.requireActual<typeof import('node:https')>('node:https'),
  request: jest.fn(),
}));
const mockedRequest = jest.mocked(httpsRequest);
const mockedAxios = axios as jest.Mocked<typeof axios>;

const PRIVATE_ANSWER = [{ address: '10.0.0.1', family: 4 }];
const PUBLIC_ANSWER = [{ address: '93.184.216.34', family: 4 }];

const momoArgs: MomoRequestToPayArgs = {
  collectionUrl: 'https://attacker.example/pay',
  apiKey: 'tenant-key-ssrf-test',
  amount: '2500',
  currency: 'UGX',
  phone: '+256700000000',
  reference: 'ssrf-reference-1',
};

function stubLookup(answers: Array<{ address: string; family: number }>) {
  return jest
    .spyOn(dnsModule.promises, 'lookup')
    .mockResolvedValue(answers as never);
}

/** Fake https.request: answers `status` (+ Location) and records options. */
function stubHttps(status: number, location?: string) {
  const calls: RequestOptions[] = [];
  const spy = mockedRequest.mockImplementation(((
    options: RequestOptions,
    cb: (res: unknown) => void,
  ) => {
    calls.push(options);
    const req = new EventEmitter() as EventEmitter & {
      end: () => void;
      destroy: () => void;
      setTimeout: () => void;
    };
    req.destroy = () => undefined;
    req.setTimeout = () => undefined;
    req.end = () => {
      const res = new EventEmitter() as EventEmitter & {
        statusCode: number;
        headers: Record<string, string>;
        resume: () => void;
      };
      res.statusCode = status;
      res.headers = location ? { location } : {};
      res.resume = () => undefined;
      cb(res);
      res.emit('data', Buffer.from('{"status":"SUCCESSFUL"}'));
      res.emit('end');
    };
    return req;
  }) as never);
  return { spy, calls };
}

describe('INV-SEC-081 tenant collection_url egress is vetted and pinned', () => {
  const originalFetch = globalThis.fetch;
  let fetchMock: jest.Mock;

  beforeEach(() => {
    fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: jest.fn().mockResolvedValue({ status: 'SUCCESSFUL' }),
    });
    Object.defineProperty(globalThis, 'fetch', {
      configurable: true,
      value: fetchMock,
      writable: true,
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
    globalThis.fetch = originalFetch;
  });

  it('refuses a request-to-pay whose hostname resolves to 10.0.0.1 before any POST', async () => {
    stubLookup(PRIVATE_ANSWER);
    mockedAxios.post.mockResolvedValue({ data: { transactionId: 'leak' } });

    await expect(raiseMomoRequestToPay(momoArgs)).rejects.toThrow(
      /Blocked provider egress/,
    );
    expect(mockedAxios.post).not.toHaveBeenCalled();
  });

  it('sends request-to-pay without redirect following, pinned to the vetted address', async () => {
    stubLookup(PUBLIC_ANSWER);
    mockedAxios.post.mockResolvedValue({ data: { transactionId: 'tx-1' } });

    await raiseMomoRequestToPay(momoArgs);

    const config = mockedAxios.post.mock.calls[0][2] as {
      maxRedirects?: number;
      proxy?: unknown;
      httpsAgent?: { options?: { lookup?: unknown } };
    };
    expect(config.maxRedirects).toBe(0);
    expect(config.proxy).toBe(false);
    const lookup = config.httpsAgent?.options?.lookup as (
      host: string,
      opts: object,
      cb: (err: unknown, address: string, family: number) => void,
    ) => void;
    const pinned = await new Promise<string>((resolve) =>
      lookup('attacker.example', {}, (_err, address) => resolve(address)),
    );
    expect(pinned).toBe('93.184.216.34');
  });

  it('treats a 302 answer to request-to-pay as a definite failure, never an acceptance', async () => {
    stubLookup(PUBLIC_ANSWER);
    const redirect = Object.assign(new Error('redirect'), {
      isAxiosError: true,
      response: {
        status: 302,
        headers: { location: 'http://169.254.169.254/' },
      },
    });
    mockedAxios.post.mockRejectedValueOnce(redirect);
    mockedAxios.isAxiosError.mockReturnValue(true);

    await expect(raiseMomoRequestToPay(momoArgs)).rejects.toBe(redirect);
  });

  it('refuses an MTN status query whose collection_url resolves to 10.0.0.1', async () => {
    stubLookup(PRIVATE_ANSWER);
    const https = stubHttps(200);

    await expect(
      queryMtnWithConfig('mtn-ssrf-ref', {
        environment: 'sandbox',
        collection_url: 'https://attacker.example/requesttopay',
        api_key: 'tenant-proxy-bearer',
      }),
    ).rejects.toThrow(/Blocked provider egress/);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(https.spy).not.toHaveBeenCalled();
  });

  it('refuses an Airtel status query answered with 302 to http://169.254.169.254', async () => {
    stubLookup(PUBLIC_ANSWER);
    const https = stubHttps(302, 'http://169.254.169.254/latest/meta-data/');

    await expect(
      queryAirtelWithConfig('airtel-ssrf-ref', {
        collection_url: 'https://attacker.example/status',
        api_key: 'tenant-proxy-bearer',
      }),
    ).rejects.toThrow(/Blocked provider egress: redirect/);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(https.spy).toHaveBeenCalledTimes(1);
    expect(https.calls[0].method).toBe('GET');
    expect(https.calls[0].hostname).toBe('attacker.example');
  });

  it('connects an allowed Airtel status query only to the vetted address', async () => {
    stubLookup(PUBLIC_ANSWER);
    const https = stubHttps(200);

    await queryAirtelWithConfig('airtel-ssrf-ref', {
      collection_url: 'https://attacker.example/status',
      api_key: 'tenant-proxy-bearer',
    });

    const agent = https.calls[0].agent as { options?: { lookup?: unknown } };
    const lookup = agent.options?.lookup as (
      host: string,
      opts: object,
      cb: (err: unknown, address: string, family: number) => void,
    ) => void;
    const pinned = await new Promise<string>((resolve) =>
      lookup('attacker.example', {}, (_err, address) => resolve(address)),
    );
    expect(pinned).toBe('93.184.216.34');
  });
});
