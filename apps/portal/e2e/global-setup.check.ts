import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { verifyLocalStack } from './global-setup.ts';
import type { LocalEnv } from './seed/local-env.ts';

const env = (dbUrl: string): LocalEnv => ({
  apiUrl: 'http://127.0.0.1:54321', dbUrl, backendUrl: 'http://127.0.0.1:3000', portalUrl: 'http://localhost:8080',
  anonKey: 'k', serviceKey: 'k', publishableKey: 'k',
});

describe('a direct Playwright run proves the stack before any test', () => {
  it('runs the backend probe for a loopback database', async () => {
    let probed = 0;
    await verifyLocalStack(env('postgresql://127.0.0.1:54322/postgres'), async () => { probed += 1; });
    assert.equal(probed, 1);
  });
  it('fails when the backend is not wired to the local stack', async () => {
    await assert.rejects(
      verifyLocalStack(env('postgresql://127.0.0.1:54322/postgres'), async () => { throw new Error('Refusing to seed: x'); }),
      /Refusing to seed/,
    );
  });
  it('refuses a hosted database without asking the backend', async () => {
    let probed = 0;
    await assert.rejects(verifyLocalStack(env('postgresql://db.example.supabase.co:5432/postgres'), async () => { probed += 1; }), /only runs against/);
    assert.equal(probed, 0);
  });
  it('the config registers the global setup outside --list', () => {
    const config = readFileSync(new URL('../playwright.roles.config.ts', import.meta.url), 'utf8');
    assert.match(config, /globalSetup: listOnly \? undefined : '\.\/e2e\/global-setup\.ts'/);
  });
});
