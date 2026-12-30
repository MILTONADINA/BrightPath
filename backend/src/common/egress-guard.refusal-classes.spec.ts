import { EventEmitter } from 'node:events';
import type { RequestOptions } from 'node:https';
import {
  ProviderEgressRefusedError,
  providerEgressGet,
  vetProviderEgress,
  type EgressRequestLike,
  type EgressResponseLike,
  type EgressTransport,
} from '../finance/provider-egress.helper';
import { pinnedLookup } from '../queues/provider-webhook-delivery.helper';
import { assertSafeFetchUrl } from './ssrf-guard';

/**
 * INV-SEC-098: one refusal test per class, driven through the REAL egress guard
 * (`vetProviderEgress` / `providerEgressGet`, the real address lists, the real
 * pinned lookup). Only the DNS answer and the socket are substituted, through
 * the guard's typed transport seam (no module mock, no cast). The import
 * worker end-to-end attacks live in import.processor.egress.spec.ts.
 */
const PUBLIC = [{ address: '93.184.216.34', family: 4 }];
type Answer = { address: string; family: number };

const neverResolves = (): Promise<Answer[]> =>
  Promise.reject(new Error('a literal host must never reach DNS'));

class FakeResponse extends EventEmitter implements EgressResponseLike {
  constructor(
    readonly statusCode: number,
    readonly headers: Record<string, string>,
  ) {
    super();
  }
  resume(): void {
    // body is discarded, as on the real response
  }
}

class FakeRequest extends EventEmitter implements EgressRequestLike {
  constructor(private readonly onEnd: () => void) {
    super();
  }
  end(): void {
    this.onEnd();
  }
  destroy(): void {
    // no socket to close
  }
}

/** Recording transport answering `status` (+ Location); never opens a socket. */
const transport = jest.fn<
  ReturnType<EgressTransport>,
  Parameters<EgressTransport>
>();

function stubHttps(status: number, location?: string): RequestOptions[] {
  const calls: RequestOptions[] = [];
  transport.mockImplementation((options, cb) => {
    calls.push(options);
    return new FakeRequest(() => {
      const res = new FakeResponse(status, location ? { location } : {});
      cb(res);
      res.emit('data', Buffer.from('first_name,last_name\nA,B'));
      res.emit('end');
    });
  });
  return calls;
}

afterEach(() => {
  transport.mockReset();
});

describe('INV-SEC-098 refusal class: scheme', () => {
  it.each([
    'http://example.com/x',
    'ftp://example.com/x',
    'file:///etc/passwd',
    'gopher://example.com/',
    'data:text/plain,x',
  ])('refuses %s before any resolution or socket', async (url) => {
    await expect(vetProviderEgress(url, neverResolves)).rejects.toThrow(
      ProviderEgressRefusedError,
    );
    await expect(assertSafeFetchUrl(url)).rejects.toThrow(/Blocked URL/);
    expect(transport).not.toHaveBeenCalled();
  });
});

// Userinfo fixtures are joined at run time so the literal source line is not a
// credential-bearing URI to secret scanners; the guard sees the identical URL.
const withUserinfo = (userinfo: string, rest: string): string =>
  'https://' + userinfo + '@' + rest;

describe('INV-SEC-098 refusal class: userinfo', () => {
  it.each([
    withUserinfo('user:pass', 'example.com/x'),
    'https://example.com@10.0.0.1/x',
    withUserinfo('public.example:443', '169.254.169.254/x'),
  ])('refuses %s', async (url) => {
    await expect(vetProviderEgress(url, neverResolves)).rejects.toThrow(
      /malformed/,
    );
    await expect(assertSafeFetchUrl(url)).rejects.toThrow(/credentials/);
  });
});

describe('INV-SEC-098 refusal class: non-public literal hosts', () => {
  it.each([
    ['loopback', 'https://127.0.0.1/'],
    ['RFC1918 10/8', 'https://10.1.2.3/'],
    ['RFC1918 172.16/12', 'https://172.16.0.9/'],
    ['RFC1918 192.168/16', 'https://192.168.1.1/'],
    ['link-local', 'https://169.254.1.1/'],
    ['AWS/GCP/Azure metadata', 'https://169.254.169.254/latest/meta-data/'],
    ['Alibaba metadata', 'https://100.100.100.200/'],
    ['this-host 0.0.0.0', 'https://0.0.0.0/'],
    ['IPv6 loopback', 'https://[::1]/'],
    ['IPv6 unspecified', 'https://[::]/'],
    ['IPv6 link-local', 'https://[fe80::1]/'],
    ['IPv6 unique-local', 'https://[fd00::1]/'],
    ['IPv6 metadata (AWS)', 'https://[fd00:ec2::254]/'],
    ['IPv4-mapped dotted loopback', 'https://[::ffff:127.0.0.1]/'],
    ['IPv4-mapped dotted metadata', 'https://[::ffff:169.254.169.254]/'],
    ['IPv4-mapped hex metadata', 'https://[::ffff:a9fe:a9fe]/'],
    ['IPv4-mapped hex loopback', 'https://[::ffff:7f00:1]/'],
    ['NAT64 embedding 10.0.0.1', 'https://[64:ff9b::a00:1]/'],
    ['6to4 embedding a private v4', 'https://[2002:a00:1::1]/'],
  ])('refuses %s (%s) without resolving', async (_name, url) => {
    await expect(vetProviderEgress(url, neverResolves)).rejects.toThrow(
      ProviderEgressRefusedError,
    );
    await expect(assertSafeFetchUrl(url)).rejects.toThrow(/Blocked URL/);
  });
});

describe('INV-SEC-098 refusal class: decimal, octal and hex host forms', () => {
  it.each([
    ['decimal 127.0.0.1', 'https://2130706433/'],
    ['decimal 169.254.169.254', 'https://2852039166/'],
    ['octal 127.0.0.1', 'https://0177.0.0.1/'],
    ['hex 127.0.0.1', 'https://0x7f.0.0.1/'],
    ['hex single-word 127.0.0.1', 'https://0x7f000001/'],
    ['hex metadata', 'https://0xa9.0xfe.0xa9.0xfe/'],
    ['short form 127.1', 'https://127.1/'],
    ['short form 10.1', 'https://10.1/'],
  ])('refuses %s (%s) without resolving', async (_name, url) => {
    await expect(vetProviderEgress(url, neverResolves)).rejects.toThrow(
      ProviderEgressRefusedError,
    );
    await expect(assertSafeFetchUrl(url)).rejects.toThrow(/Blocked URL/);
  });
});

describe('INV-SEC-098 refusal class: a name that resolves to a non-public address', () => {
  it.each([
    ['loopback', '127.0.0.1'],
    ['RFC1918', '10.0.0.1'],
    ['metadata', '169.254.169.254'],
    ['CGNAT metadata', '100.100.100.200'],
    ['IPv4-mapped IPv6 metadata', '::ffff:a9fe:a9fe'],
    ['IPv6 loopback', '::1'],
  ])('refuses a name answering %s', async (_name, address) => {
    const resolver = () =>
      Promise.resolve([{ address, family: address.includes(':') ? 6 : 4 }]);
    await expect(
      providerEgressGet(
        'https://rebind.example/x',
        { headers: {}, timeoutMs: 1000 },
        resolver,
        transport,
      ),
    ).rejects.toThrow(/non_public_address/);
    expect(transport).not.toHaveBeenCalled();
  });

  it('refuses when ONE of several answers is non-public', async () => {
    const resolver = () =>
      Promise.resolve([...PUBLIC, { address: '10.0.0.1', family: 4 }]);
    await expect(
      vetProviderEgress('https://mixed.example/x', resolver),
    ).rejects.toThrow(/non_public_address/);
  });

  it('refuses a name that does not resolve', async () => {
    await expect(
      vetProviderEgress('https://nx.example/x', () => Promise.resolve([])),
    ).rejects.toThrow(/unresolved/);
  });

  it('allows an adjacent public address', async () => {
    await expect(
      vetProviderEgress('https://ok.example/x', () => Promise.resolve(PUBLIC)),
    ).resolves.toBeDefined();
  });
});

describe('INV-SEC-098 refusal class: redirect to a refused address', () => {
  it.each([
    [301, 'http://169.254.169.254/latest/meta-data/'],
    [302, 'https://10.0.0.1/admin'],
    [307, 'https://127.0.0.1/'],
    [308, 'https://[::1]/'],
  ])(
    'a %i answer is refused, never followed (Location %s)',
    async (status, loc) => {
      const calls = stubHttps(status, loc);
      await expect(
        providerEgressGet(
          'https://public.example/file.csv',
          { headers: {}, timeoutMs: 1000 },
          () => Promise.resolve(PUBLIC),
          transport,
        ),
      ).rejects.toThrow(/redirect/);
      expect(calls).toHaveLength(1); // exactly one socket: no second hop
      expect(calls[0].hostname).toBe('public.example');
    },
  );
});

describe('INV-SEC-098 refusal class: DNS rebinding', () => {
  it('connects only to the vetted address even if a later lookup would answer private', async () => {
    const answers: Answer[][] = [PUBLIC, [{ address: '10.0.0.1', family: 4 }]];
    const resolver = jest.fn(() => Promise.resolve(answers.shift() ?? []));
    const { agent } = await vetProviderEgress(
      'https://flip.example/x',
      resolver,
    );
    // The client's own re-resolution is replaced by the pinned lookup, so the
    // second (private) answer can never be reached by the socket.
    const lookup = agent.options.lookup;
    if (!lookup) throw new Error('the guard agent must carry a pinned lookup');
    const address = await new Promise<string | Answer[]>((resolve) =>
      lookup('flip.example', {}, (_e, a) => resolve(a)),
    );
    expect(address).toBe('93.184.216.34');
    expect(resolver).toHaveBeenCalledTimes(1);
  });

  it('the pinned lookup answers the vetted address for the all:true form too', () => {
    const lookup = pinnedLookup('93.184.216.34', 4);
    let got: string | Answer[] = [];
    lookup('anything.example', { all: true }, (_e, a) => (got = a));
    expect(got).toEqual([{ address: '93.184.216.34', family: 4 }]);
  });

  it('every request resolves afresh: a flip to private between two requests is refused', async () => {
    stubHttps(200);
    const answers: Answer[][] = [PUBLIC, [{ address: '10.0.0.1', family: 4 }]];
    const resolver = () => Promise.resolve(answers.shift() ?? []);
    const init = { headers: {}, timeoutMs: 1000 };
    await expect(
      providerEgressGet('https://flip.example/x', init, resolver, transport),
    ).resolves.toBeDefined();
    await expect(
      providerEgressGet('https://flip.example/x', init, resolver, transport),
    ).rejects.toThrow(/non_public_address/);
    expect(transport).toHaveBeenCalledTimes(1);
  });
});
