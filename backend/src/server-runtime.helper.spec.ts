import { resolveTrustProxyHops } from './server-runtime.helper';

describe('resolveTrustProxyHops', () => {
  it('refuses an unknown topology when unset or blank', () => {
    expect(() => resolveTrustProxyHops({})).toThrow('TRUST_PROXY_HOPS');
    expect(() => resolveTrustProxyHops({ TRUST_PROXY_HOPS: '' })).toThrow(
      'TRUST_PROXY_HOPS',
    );
    expect(() => resolveTrustProxyHops({ TRUST_PROXY_HOPS: '   ' })).toThrow(
      'TRUST_PROXY_HOPS',
    );
  });

  it('accepts an explicit hop count, including 0 to trust no proxy', () => {
    expect(resolveTrustProxyHops({ TRUST_PROXY_HOPS: '2' })).toBe(2);
    expect(resolveTrustProxyHops({ TRUST_PROXY_HOPS: ' 0 ' })).toBe(0);
  });

  it.each(['true', 'all', 'loopback', '-1', '1.5', '11', 'abc'])(
    'rejects %s so a spoofable trust-everything setting cannot boot',
    (value) => {
      expect(() => resolveTrustProxyHops({ TRUST_PROXY_HOPS: value })).toThrow(
        'TRUST_PROXY_HOPS must be an integer from 0 to 10',
      );
    },
  );
});
