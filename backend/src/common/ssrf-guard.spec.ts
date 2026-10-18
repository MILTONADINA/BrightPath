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

const mockLookup = dns.lookup as unknown as jest.Mock;

describe('ssrf-guard', () => {
  afterEach(() => jest.clearAllMocks());

  describe('isBlockedIpv4', () => {
    it.each([
      ['127.0.0.1', true], // loopback
      ['10.1.2.3', true], // private
      ['172.16.0.1', true], // private
      ['172.31.255.255', true], // private
      ['192.168.1.1', true], // private
      ['169.254.169.254', true], // cloud metadata
      ['0.0.0.0', true], // "this host"
      ['8.8.8.8', false], // public
      ['172.32.0.1', false], // just outside the private /12
    ])('%s -> %s', (ip, blocked) => {
      expect(isBlockedIpv4(ip as string)).toBe(blocked);
    });

    it('blocks malformed IPv4 (fail closed)', () => {
      expect(isBlockedIpv4('1.2.3')).toBe(true);
      expect(isBlockedIpv4('a.b.c.d')).toBe(true);
    });
  });

  describe('isBlockedIpv6', () => {
    it.each([
      ['::1', true], // loopback
      ['::', true], // unspecified
      ['fe80::1', true], // link-local
      ['fc00::1', true], // unique-local
      ['fd12::1', true], // unique-local
      ['::ffff:169.254.169.254', true], // IPv4-mapped metadata (dotted)
      ['::ffff:7f00:1', true], // IPv4-mapped loopback in HEX (bypass regression)
      ['::ffff:a9fe:a9fe', true], // IPv4-mapped metadata in HEX (bypass)
      ['0:0:0:0:0:ffff:7f00:1', true], // fully-expanded hex loopback
      ['::7f00:1', true], // IPv4-compatible loopback (deprecated ::a.b.c.d)
      ['::ffff:808:808', false], // IPv4-mapped 8.8.8.8 (public) — not blocked
      ['2606:4700:4700::1111', false], // public
    ])('%s -> %s', (ip, blocked) => {
      expect(isBlockedIpv6(ip as string)).toBe(blocked);
    });

    // An address the expander cannot parse must NOT be treated as public — a
    // permissive fallback here is a straight SSRF bypass.
    it.each([
      ['1::2::3'], // two '::' compressions
      ['1:2:3:4:5:6:7:8::9'], // more hextets than the 8 slots allow
      ['1:2:3'], // uncompressed but short of 8 hextets
      ['xyz::1'], // non-hex hextet
      ['10000::1'], // hextet above 0xffff
    ])('fails closed on the unparseable literal %s', (ip) => {
      expect(isBlockedIpv6(ip)).toBe(true);
    });

    it('still blocks a loopback embedded as an out-of-range dotted quad', () => {
      // The quad is invalid (300 > 255) so it is NOT folded into two hextets;
      // the remaining 0-prefixed address must stay blocked, not fall through.
      expect(isBlockedIpv6('::300.1.2.3')).toBe(true);
    });
  });

  describe('isBlockedAddress', () => {
    it('fails closed on unparseable input', () => {
      expect(isBlockedAddress('not-an-ip')).toBe(true);
    });
  });

  describe('assertSafeFetchUrl', () => {
    it('rejects non-https schemes', async () => {
      await expect(
        assertSafeFetchUrl('http://example.com/file.csv'),
      ).rejects.toThrow('https only');
      expect(mockLookup).not.toHaveBeenCalled();
    });

    it('rejects a malformed URL', async () => {
      await expect(assertSafeFetchUrl('not a url')).rejects.toThrow(
        'malformed',
      );
    });

    it('blocks the cloud metadata IP literal without a DNS lookup', async () => {
      await expect(
        assertSafeFetchUrl('https://169.254.169.254/latest/meta-data/'),
      ).rejects.toThrow('private address');
      expect(mockLookup).not.toHaveBeenCalled();
    });

    it('blocks a localhost IP literal', async () => {
      await expect(
        assertSafeFetchUrl('https://127.0.0.1/file.csv'),
      ).rejects.toThrow('private address');
    });

    it('allows a public IP literal and skips the DNS lookup entirely', async () => {
      const url = await assertSafeFetchUrl('https://93.184.216.34/file.csv');
      expect(url.hostname).toBe('93.184.216.34');
      expect(url.pathname).toBe('/file.csv');
      expect(mockLookup).not.toHaveBeenCalled();
    });

    it('blocks a host that resolves to a private address (DNS rebinding)', async () => {
      mockLookup.mockResolvedValue([{ address: '10.0.0.5', family: 4 }]);
      await expect(
        assertSafeFetchUrl('https://internal.attacker.test/file.csv'),
      ).rejects.toThrow('private address');
    });

    it('blocks when ANY resolved address is private', async () => {
      mockLookup.mockResolvedValue([
        { address: '8.8.8.8', family: 4 },
        { address: '169.254.169.254', family: 4 },
      ]);
      await expect(
        assertSafeFetchUrl('https://mixed.test/file.csv'),
      ).rejects.toThrow('private address');
    });

    it('allows a public https URL and returns the parsed URL', async () => {
      mockLookup.mockResolvedValue([{ address: '93.184.216.34', family: 4 }]);
      const url = await assertSafeFetchUrl('https://example.com/file.csv');
      expect(url).toBeInstanceOf(URL);
      expect(url.hostname).toBe('example.com');
    });

    it('rejects a host that does not resolve', async () => {
      mockLookup.mockResolvedValue([]);
      await expect(
        assertSafeFetchUrl('https://nxdomain.test/file.csv'),
      ).rejects.toThrow('did not resolve');
    });
  });
});
