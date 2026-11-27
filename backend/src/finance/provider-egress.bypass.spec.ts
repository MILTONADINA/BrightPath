import { vetProviderEgress } from './provider-egress.helper';
import { isBlockedAddress } from '../common/ssrf-guard';

const pub = [{ address: '93.184.216.34', family: 4 }];
const run = (url: string, answers = pub) =>
  vetProviderEgress(url, () => Promise.resolve(answers));

describe('INV-SEC-081 adversarial bypass attempts', () => {
  it.each([
    'https://[::ffff:127.0.0.1]/x',
    'https://[::ffff:7f00:1]/x',
    'https://[::ffff:a9fe:a9fe]/x',
    'https://2130706433/x',
    'https://0x7f000001/x',
    'https://0177.0.0.1/x',
    'https://127.1/x',
    'https://0.0.0.0/x',
    'https://169.254.169.254/x',
    'https://[::1]/x',
    'https://[fe80::1]/x',
    'https://[64:ff9b::7f00:1]/x',
    'https://[2002:7f00:1::]/x',
    'https://100.100.100.200/x',
    'http://example.com/x',
    'https://user:pw@example.com/x',
    'https://127.0.0.1.:443/x',
  ])('refuses literal %s', async (u) => {
    await expect(run(u)).rejects.toThrow(/Blocked provider egress/);
  });

  it('refuses when any of several A records is private', async () => {
    await expect(
      run('https://x.example/', [...pub, { address: '10.0.0.5', family: 4 }]),
    ).rejects.toThrow(/Blocked/);
  });
  it('refuses private as first of multiple answers', async () => {
    await expect(
      run('https://x.example/', [{ address: '127.0.0.1', family: 4 }, ...pub]),
    ).rejects.toThrow(/Blocked/);
  });
  it('refuses a trailing-dot name that resolves privately and unresolved', async () => {
    await expect(
      run('https://localhost./', [{ address: '127.0.0.1', family: 4 }]),
    ).rejects.toThrow(/Blocked/);
    await expect(run('https://nx.example/', [])).rejects.toThrow(/Blocked/);
  });
  it('refuses a mapped IPv6 DNS answer', async () => {
    await expect(
      run('https://x.example/', [{ address: '::ffff:10.0.0.1', family: 6 }]),
    ).rejects.toThrow(/Blocked/);
  });
  it('isBlockedAddress handles zone ids and public addresses', () => {
    expect(isBlockedAddress('fe80::1%eth0')).toBe(true);
    expect(isBlockedAddress('93.184.216.34')).toBe(false);
    expect(isBlockedAddress('2606:2800:220:1:248:1893:25c8:1946')).toBe(false);
  });
});
