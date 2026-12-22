// INV-SEC-051: req.ip is the address the trusted proxy hop(s) appended, never a
// value the client typed. Runs against a real Express instance with the hop
// count configureApp applies (resolveTrustProxyHops), so Express's own
// trust-proxy resolution is under test, not a mocked req.ip. That configureApp
// applies the setting is proven in app-setup.spec.ts.
import express from 'express';
import request from 'supertest';
import { resolveTrustProxyHops } from './server-runtime.helper';

async function ipFor(
  environment: Record<string, string | undefined>,
  forwardedFor?: string,
): Promise<string> {
  const instance = express();
  instance.set('trust proxy', resolveTrustProxyHops(environment));
  instance.get('/probe-ip', (req, res) => {
    res.json({ ip: req.ip });
  });
  const call = request(instance).get('/probe-ip');
  const res = await (forwardedFor
    ? call.set('X-Forwarded-For', forwardedFor)
    : call);
  return res.body.ip;
}

describe('trust proxy (INV-SEC-051)', () => {
  it('one configured hop takes the proxy-appended entry, not the client-typed entry', async () => {
    await expect(
      ipFor({ TRUST_PROXY_HOPS: '1' }, '6.6.6.6, 10.0.0.1'),
    ).resolves.toBe('10.0.0.1');
  });

  it('one configured hop uses the entry the trusted proxy saw', async () => {
    await expect(ipFor({ TRUST_PROXY_HOPS: '1' }, '203.0.113.9')).resolves.toBe(
      '203.0.113.9',
    );
  });

  it('two configured hops skip exactly the two proxy-appended entries', async () => {
    await expect(
      ipFor({ TRUST_PROXY_HOPS: '2' }, '6.6.6.6, 198.51.100.7, 10.0.0.1'),
    ).resolves.toBe('198.51.100.7');
  });

  it('falls back to the socket peer when no proxy header is present', async () => {
    await expect(ipFor({ TRUST_PROXY_HOPS: '1' })).resolves.toMatch(
      /127\.0\.0\.1$|^::1$/,
    );
  });
});
