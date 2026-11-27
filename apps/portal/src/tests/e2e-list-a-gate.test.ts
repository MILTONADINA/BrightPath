import assert from 'node:assert/strict';
import { describe, it } from 'vitest';
import { appHostIsLoopback, listAMissing } from '../../e2e/list-a-gate';

/**
 * The list A gate declares write journeys only for a loopback portal. RFC 6761
 * reserves `.localhost` for loopback, so the staging origin bp-staging.localhost
 * is admitted; every other condition of the gate is unchanged.
 */
describe('list A gate: loopback portal host', () => {
  it('admits an unset APP_URL and the literal loopback hosts', () => {
    assert.equal(appHostIsLoopback(undefined), true);
    for (const url of ['http://localhost:8080', 'http://127.0.0.1:8080', 'http://[::1]:8080']) {
      assert.equal(appHostIsLoopback(url), true, url);
    }
  });

  it('admits names under the .localhost loopback domain (the staging origin)', () => {
    assert.equal(appHostIsLoopback('https://bp-staging.localhost:18443'), true);
    assert.equal(appHostIsLoopback('https://a.b.localhost'), true);
    assert.equal(appHostIsLoopback('https://BP-STAGING.LOCALHOST:18443'), true);
  });

  it('refuses hosted names that only look like localhost', () => {
    for (const url of [
      'https://bp-staging.localhost.example.com',
      'https://localhost.example.com',
      'https://evil-localhost',
      'https://xlocalhost',
      'https://bright-path-ten.vercel.app',
      'https://127.0.0.2.nip.io',
      'not a url',
    ]) {
      assert.equal(appHostIsLoopback(url), false, url);
    }
  });

  it('keeps the opt-in and the hosted-URL refusal in listAMissing', () => {
    const saved = { opt: process.env.E2E_LIST_A_JOURNEYS, app: process.env.APP_URL };
    try {
      delete process.env.E2E_LIST_A_JOURNEYS;
      process.env.APP_URL = 'https://bp-staging.localhost:18443';
      assert.deepEqual(listAMissing([], {}), ['E2E_LIST_A_JOURNEYS=true']);
      process.env.E2E_LIST_A_JOURNEYS = 'true';
      assert.deepEqual(listAMissing([], {}), []);
      assert.deepEqual(listAMissing([], { E2E_SEEDED: undefined }), ['E2E_SEEDED']);
      process.env.APP_URL = 'https://bright-path-ten.vercel.app';
      assert.deepEqual(listAMissing([], {}), ['a loopback APP_URL (local staging only)']);
    } finally {
      if (saved.opt === undefined) delete process.env.E2E_LIST_A_JOURNEYS;
      else process.env.E2E_LIST_A_JOURNEYS = saved.opt;
      if (saved.app === undefined) delete process.env.APP_URL;
      else process.env.APP_URL = saved.app;
    }
  });
});
