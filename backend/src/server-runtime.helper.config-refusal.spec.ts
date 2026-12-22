import { resolveTrustProxyHops } from './server-runtime.helper';

describe('F-025 explicit proxy topology', () => {
  it.each([undefined, '', ' \t '])(
    'refuses absent or blank TRUST_PROXY_HOPS (%p)',
    (value) => {
      expect(() => resolveTrustProxyHops({ TRUST_PROXY_HOPS: value })).toThrow(
        'TRUST_PROXY_HOPS must be an integer from 0 to 10',
      );
    },
  );
  it.each(['0', '1', '2', '10'])('accepts explicit topology %s', (value) => {
    expect(resolveTrustProxyHops({ TRUST_PROXY_HOPS: value })).toBe(
      Number(value),
    );
  });
});
