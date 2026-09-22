import assert from 'node:assert/strict';
import test from 'node:test';

import { resolveCrawlConfig } from './crawl-config.mjs';

const credentials = {
  BRIGHTPATH_CRAWL_EMAIL: 'crawler@example.test',
  BRIGHTPATH_CRAWL_PASSWORD: 'fixture-only-password',
};

test('defaults to the loopback portal without storing credentials in source config', () => {
  assert.deepEqual(resolveCrawlConfig(credentials), {
    baseUrl: 'http://127.0.0.1:8080',
    email: 'crawler@example.test',
    password: 'fixture-only-password',
    environment: 'local',
  });
});

test('requires both credentials', () => {
  assert.throws(() => resolveCrawlConfig({}), /BRIGHTPATH_CRAWL_EMAIL is required/);
  assert.throws(
    () => resolveCrawlConfig({ BRIGHTPATH_CRAWL_EMAIL: 'crawler@example.test' }),
    /BRIGHTPATH_CRAWL_PASSWORD is required/,
  );
});

test('refuses every named BrightPath production host even with staging opt-in', () => {
  for (const hostname of [
    'bright-path-ten.vercel.app',
    'brightpath-backend-delta.vercel.app',
    'marketing-plum-sigma.vercel.app',
    'goyccjlekcczyyjipcqx.supabase.co',
  ]) {
    assert.throws(
      () => resolveCrawlConfig({
        ...credentials,
        BRIGHTPATH_CRAWL_BASE_URL: `https://${hostname}`,
        BRIGHTPATH_CRAWL_STAGING_APPROVED: 'true',
      }),
      /protected production host/,
    );
  }
});

test('requires an explicit opt-in for non-loopback targets', () => {
  assert.throws(
    () => resolveCrawlConfig({
      ...credentials,
      BRIGHTPATH_CRAWL_BASE_URL: 'https://preview.example.test',
    }),
    /STAGING_APPROVED=true/,
  );
});

test('admits an explicitly approved HTTPS staging target', () => {
  assert.equal(resolveCrawlConfig({
    ...credentials,
    BRIGHTPATH_CRAWL_BASE_URL: 'https://preview.example.test',
    BRIGHTPATH_CRAWL_STAGING_APPROVED: 'true',
  }).environment, 'staging');
});

test('rejects cleartext staging', () => {
  assert.throws(
    () => resolveCrawlConfig({
      ...credentials,
      BRIGHTPATH_CRAWL_BASE_URL: 'http://preview.example.test',
      BRIGHTPATH_CRAWL_STAGING_APPROVED: 'true',
    }),
    /staging crawl requires HTTPS/,
  );
});

test('rejects URL credentials and non-HTTP schemes', () => {
  assert.throws(
    () => resolveCrawlConfig({
      ...credentials,
      BRIGHTPATH_CRAWL_BASE_URL: 'https://user:pass@preview.example.test',
      BRIGHTPATH_CRAWL_STAGING_APPROVED: 'true',
    }),
    /credential-free HTTP/,
  );
  assert.throws(
    () => resolveCrawlConfig({
      ...credentials,
      BRIGHTPATH_CRAWL_BASE_URL: 'file:///tmp/portal',
      BRIGHTPATH_CRAWL_STAGING_APPROVED: 'true',
    }),
    /credential-free HTTP/,
  );
});

test('rejects a base URL with a path, query, or fragment', () => {
  for (const suffix of ['/portal', '/?tenant=a', '/#admin']) {
    assert.throws(
      () => resolveCrawlConfig({
        ...credentials,
        BRIGHTPATH_CRAWL_BASE_URL: `https://preview.example.test${suffix}`,
        BRIGHTPATH_CRAWL_STAGING_APPROVED: 'true',
      }),
      /only scheme, host, and optional port/,
    );
  }
});
