import { promises as dns } from 'node:dns';
import {
  assertSafeFetchUrl,
  isBlockedAddress,
  isBlockedIpv4,
  isBlockedIpv6,
} from './ssrf-guard';

jest.mock('node:dns', () => ({
  promises: { lookup: jest.fn() },
}));

const mockLookup = jest.mocked(dns.lookup);

/**
 * INV-SEC-081: the shared SSRF guard is the ONE authoritative non-public
 * address list. Every consumer (assertSafeFetchUrl, the SMTP connection test,
 * the payment-gateway URL validator, webhook vetting) must refuse the shared
 * CGNAT / special-purpose / benchmarking / documentation / multicast ranges
 * and the IPv6 translation prefixes that embed an IPv4 destination.
 */
describe('ssrf-guard non-public ranges (INV-SEC-081)', () => {
  afterEach(() => jest.clearAllMocks());

  it.each([
    '100.64.0.1', // 100.64/10 shared CGNAT (overlay / provider internals)
    '100.100.100.200', // Alibaba Cloud metadata inside 100.64/10
    '100.127.255.255',
    '192.0.0.1', // 192.0.0/24 IETF special-purpose
    '192.0.2.10', // TEST-NET-1
    '198.18.0.1', // 198.18/15 benchmarking
    '198.19.255.254',
    '198.51.100.7', // TEST-NET-2
    '203.0.113.9', // TEST-NET-3
    '224.0.0.1', // multicast
    '240.0.0.1', // reserved
    '255.255.255.255', // broadcast
  ])('isBlockedIpv4 refuses %s', (ip) => {
    expect(isBlockedIpv4(ip)).toBe(true);
    expect(isBlockedAddress(ip)).toBe(true);
  });

  it.each([
    '100.63.255.255',
    '100.128.0.1',
    '198.17.0.1',
    '198.20.0.1',
    '223.255.255.254',
    '8.8.8.8',
  ])('isBlockedIpv4 still allows public %s', (ip) => {
    expect(isBlockedIpv4(ip)).toBe(false);
  });

  it.each([
    '64:ff9b::a00:1', // NAT64 embedding 10.0.0.1
    '64:ff9b::a9fe:a9fe', // NAT64 embedding the metadata address
    '64:ff9b:1::1', // local-use NAT64 64:ff9b:1::/48
    '2002:a00:1::1', // 6to4 embedding 10.0.0.1
    '2002:808:808::1', // 6to4 is a translation prefix: refused as a class
    'ff02::1', // multicast
    '2001:db8::1', // documentation
  ])('isBlockedIpv6 refuses %s', (ip) => {
    expect(isBlockedIpv6(ip)).toBe(true);
    expect(isBlockedAddress(ip)).toBe(true);
  });

  it.each(['2606:4700:4700::1111', '2001:4860:4860::8888'])(
    'isBlockedIpv6 still allows public %s',
    (ip) => {
      expect(isBlockedIpv6(ip)).toBe(false);
    },
  );

  it('INV-SEC-081: site-local fec0::/10 and Teredo 2001::/32 are non-public; ordinary 2001: space is not', () => {
    expect(isBlockedIpv6('fec0::1')).toBe(true);
    expect(isBlockedIpv6('feff::1')).toBe(true);
    expect(isBlockedIpv6('2001:0:4136:e378:8000:63bf:3fff:fdd2')).toBe(true);
    expect(isBlockedIpv6('2001:4860:4860::8888')).toBe(false);
    expect(isBlockedIpv6('2606:4700:4700::1111')).toBe(false);
  });

  it('assertSafeFetchUrl refuses a hostname resolving into 100.64/10', async () => {
    mockLookup.mockResolvedValue([{ address: '100.100.100.200', family: 4 }]);
    await expect(
      assertSafeFetchUrl('https://files.attacker.example/x.csv'),
    ).rejects.toThrow(/private address 100\.100\.100\.200/);
  });

  it('assertSafeFetchUrl refuses a NAT64 literal embedding a private IPv4', async () => {
    await expect(
      assertSafeFetchUrl('https://[64:ff9b::a00:1]/x.csv'),
    ).rejects.toThrow(/Blocked URL/);
    expect(mockLookup).not.toHaveBeenCalled();
  });
});
