// INV-SEC-051: req.ip is the address the single trusted proxy appended, never a
// value the client typed. The helper runs against a real Express instance, so
// Express's own trust-proxy resolution is under test, not a mocked req.ip.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import express from 'express';
import request from 'supertest';
import type { INestApplication } from '@nestjs/common';
import { trustSingleProxyHop } from './app-trust-proxy.helper';

function nestShell(instance: express.Express): INestApplication {
  return {
    getHttpAdapter: () => ({ getInstance: () => instance }),
  } as unknown as INestApplication;
}

async function ipFor(forwardedFor?: string): Promise<string> {
  const instance = express();
  trustSingleProxyHop(nestShell(instance));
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
  it('takes the hop the proxy appended, not the client-typed leftmost entry', async () => {
    await expect(ipFor('6.6.6.6, 10.0.0.1')).resolves.toBe('10.0.0.1');
  });

  it('a single entry is what the one trusted proxy saw', async () => {
    await expect(ipFor('203.0.113.9')).resolves.toBe('203.0.113.9');
  });

  it('falls back to the socket peer when no proxy header is present', async () => {
    await expect(ipFor()).resolves.toMatch(/127\.0\.0\.1$|^::1$/);
  });

  it('configureApp applies it to the real application', () => {
    const source = readFileSync(join(__dirname, 'app-setup.ts'), 'utf8');
    expect(source).toMatch(/^\s*trustSingleProxyHop\(app\);/m);
  });
});
