import {
  isNonPublicAddress,
  isRedirectStatus,
  normalizeIpv4Literal,
  vetDestinationUrl,
  vetResolvedAddresses,
} from './graph-provider-webhook-delivery-policy-helper';

describe('normalizeIpv4Literal (the way inet_aton and the URL parser read a host)', () => {
  it.each([
    ['127.0.0.1', '127.0.0.1'],
    ['2130706433', '127.0.0.1'],
    ['0x7f000001', '127.0.0.1'],
    ['0177.0.0.1', '127.0.0.1'],
    ['127.1', '127.0.0.1'],
    ['127.0.1', '127.0.0.1'],
    ['1.65535', '1.0.255.255'],
    ['10.1.2', '10.1.0.2'],
    ['0x0', '0.0.0.0'],
    ['0', '0.0.0.0'],
  ])('%s -> %s', (host, out) => {
    expect(normalizeIpv4Literal(host)).toBe(out);
  });
  it.each([
    'example.com',
    'a.b.c.d',
    '1.2.3.4.5',
    '08.0.0.1',
    '1..2',
    '',
    'xyz',
    '0xzz',
    '1.2.3.-4',
  ])('%j is not a numeric literal', (host) => {
    expect(normalizeIpv4Literal(host)).toBeNull();
  });
  it.each([
    '256.1.1.1',
    '4294967296',
    '1.2.3.256',
    '1.16777216',
    '999.999.999.999',
    '1.2.65536',
  ])('%s is out of range', (host) => {
    expect(normalizeIpv4Literal(host)).toBe('invalid');
  });
});

describe('isNonPublicAddress fails closed', () => {
  it.each([
    'not-an-ip',
    '',
    '127.0.0.1',
    '10.0.0.1',
    '172.16.0.1',
    '192.168.1.1',
    '169.254.169.254',
    '0.0.0.0',
    '100.64.0.1',
    '100.127.255.255',
    '192.0.0.1',
    '192.0.2.5',
    '198.18.0.1',
    '198.19.255.255',
    '198.51.100.7',
    '203.0.113.9',
    '224.0.0.1',
    '240.0.0.1',
    '255.255.255.255',
    '::1',
    '::',
    'fe80::1',
    'fc00::1',
    'ff02::1',
    'FF02::1',
    '2001:db8::1',
    '2001:DB8:abcd::1',
    '64:ff9b::7f00:1',
    '::ffff:127.0.0.1',
  ])('%s is non-public', (a) => {
    expect(isNonPublicAddress(a)).toBe(true);
  });
  it.each([
    '8.8.8.8',
    '1.1.1.1',
    '100.63.255.255',
    '100.128.0.1',
    '198.17.0.1',
    '198.20.0.1',
    '2606:4700:4700::1111',
    '2a00:1450:4009:81f::200e',
  ])('%s is public', (a) => {
    expect(isNonPublicAddress(a)).toBe(false);
  });
});

describe('vetDestinationUrl', () => {
  it('accepts an https hostname with no literal address', () => {
    const v = vetDestinationUrl('https://hooks.example.com/path?x=1');
    expect(v.ok && v.literal).toBeNull();
  });
  it('accepts a public literal (pinned directly)', () => {
    const v = vetDestinationUrl('https://8.8.8.8/hook');
    expect(v.ok && v.literal).toBe('8.8.8.8');
    const v6 = vetDestinationUrl('https://[2606:4700:4700::1111]/hook');
    expect(v6.ok && v6.literal).toBe('2606:4700:4700::1111');
  });
  it.each([
    ['not a URL', 'nope', 'malformed'],
    ['plain http', 'http://hooks.example.com/', 'not_https'],
    [
      'credentials in the URL',
      'https://user:pw@hooks.example.com/',
      'malformed',
    ],
    ['username only', 'https://user@hooks.example.com/', 'malformed'],
    ['file scheme', 'file:///etc/passwd', 'not_https'],
    ['loopback literal', 'https://127.0.0.1/', 'non_public_address'],
    [
      'loopback written as decimal',
      'https://2130706433/',
      'non_public_address',
    ],
    ['loopback written as hex', 'https://0x7f000001/', 'non_public_address'],
    ['loopback written as octal', 'https://0177.0.0.1/', 'non_public_address'],
    ['IPv6 loopback', 'https://[::1]/', 'non_public_address'],
    [
      'IPv6 mapped IPv4 loopback',
      'https://[::ffff:7f00:1]/',
      'non_public_address',
    ],
    [
      'metadata address',
      'https://169.254.169.254/latest',
      'non_public_address',
    ],
  ])('refuses %s', (_n, url, reason) => {
    expect(vetDestinationUrl(url)).toEqual({ ok: false, reason });
  });
});

describe('vetResolvedAddresses (resolved-address pinning)', () => {
  const url = 'https://hooks.example.com/hook';
  it('pins the first public answer and reports its family', () => {
    expect(
      vetResolvedAddresses(url, [
        { address: '8.8.8.8' },
        { address: '1.1.1.1' },
      ]),
    ).toEqual({
      allow: true,
      hostname: 'hooks.example.com',
      vettedAddress: '8.8.8.8',
      family: 4,
    });
    expect(
      vetResolvedAddresses(url, [
        { address: '2606:4700:4700::1111', family: 6 },
      ]),
    ).toMatchObject({
      allow: true,
      vettedAddress: '2606:4700:4700::1111',
      family: 6,
    });
  });
  it('a literal destination needs no resolver answers and ignores them', () => {
    expect(vetResolvedAddresses('https://8.8.4.4/x', [])).toEqual({
      allow: true,
      hostname: '8.8.4.4',
      vettedAddress: '8.8.4.4',
      family: 4,
    });
    expect(
      vetResolvedAddresses('https://[2606:4700:4700::1111]/x', [
        { address: '127.0.0.1' },
      ]),
    ).toMatchObject({ family: 6 });
  });
  it('propagates the static URL denial without consulting answers', () => {
    expect(
      vetResolvedAddresses('http://hooks.example.com/', [
        { address: '8.8.8.8' },
      ]),
    ).toEqual({ allow: false, reason: 'not_https' });
    expect(
      vetResolvedAddresses('https://127.0.0.1/', [{ address: '8.8.8.8' }]),
    ).toEqual({
      allow: false,
      reason: 'non_public_address',
    });
  });
  it('no answers is unresolved', () => {
    expect(vetResolvedAddresses(url, [])).toEqual({
      allow: false,
      reason: 'unresolved',
    });
  });
  it('ANY non-public answer denies the whole set; a flip after a public registration is rebinding', () => {
    const mixed = [{ address: '8.8.8.8' }, { address: '10.0.0.5' }];
    expect(vetResolvedAddresses(url, mixed)).toEqual({
      allow: false,
      reason: 'non_public_address',
    });
    expect(vetResolvedAddresses(url, mixed, true)).toEqual({
      allow: false,
      reason: 'rebinding',
    });
    expect(vetResolvedAddresses(url, [{ address: 'garbage' }], true)).toEqual({
      allow: false,
      reason: 'rebinding',
    });
  });
});

describe('isRedirectStatus', () => {
  it('flags only 3xx', () => {
    for (const s of [300, 301, 302, 307, 308, 399])
      expect(isRedirectStatus(s)).toBe(true);
    for (const s of [200, 204, 299, 400, 500, 0])
      expect(isRedirectStatus(s)).toBe(false);
  });
});

describe('attempt revalidation and history classes', () => {
  // imported lazily to keep the SSRF block above focused
  const m = jest.requireActual(
    './graph-provider-webhook-delivery-policy-helper',
  ) as typeof import('./graph-provider-webhook-delivery-policy-helper');

  it('every attempt rechecks admission first, then revocation, then activity', () => {
    expect(
      m.attemptPrecondition({
        subscriptionStatus: 'ACTIVE',
        featureAdmitted: true,
      }),
    ).toEqual({ proceed: true });
    expect(
      m.attemptPrecondition({
        subscriptionStatus: 'REVOKED',
        featureAdmitted: false,
      }),
    ).toEqual({
      proceed: false,
      reason: 'not_admitted',
    });
    expect(
      m.attemptPrecondition({
        subscriptionStatus: 'REVOKED',
        featureAdmitted: true,
      }),
    ).toEqual({
      proceed: false,
      reason: 'revoked',
    });
    for (const status of ['PAUSED', 'DISABLED', '', 'active']) {
      expect(
        m.attemptPrecondition({
          subscriptionStatus: status,
          featureAdmitted: true,
        }),
      ).toEqual({
        proceed: false,
        reason: 'disabled',
      });
    }
  });
  it('history records a status class, never a body', () => {
    expect(m.statusClass({ kind: 'response', status: 503 } as never)).toBe(
      '5xx',
    );
    expect(m.statusClass({ kind: 'response', status: 204 } as never)).toBe(
      '2xx',
    );
    expect(
      m.statusClass({ kind: 'denied', reason: 'rebinding' } as never),
    ).toBe('denied:rebinding');
    expect(m.statusClass({ kind: 'timeout' } as never)).toBe('timeout');
  });
});
