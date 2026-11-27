import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { assertDbName, assertLocalEndpoint, assertLocalHost, resolveLocalEnv } from './local-env.ts';

const HOSTILE = [
  'http://evil.example',
  'http://localhost.evil.com',
  'http://127.0.0.1.evil.com',
  'http://127.0.0.1@evil.com',
  'http://localhost:80@evil.com:54321',
  'http://localhost./',
  'http://0.0.0.0:54321',
  'http://[::1]:54321',
  'not a url',
  '',
];

describe('assertLocalHost accepts loopback only', () => {
  it('accepts 127.0.0.1 and localhost on any port', () => {
    for (const url of ['http://127.0.0.1:54321', 'http://localhost:8080', 'postgresql://postgres:pw@127.0.0.1:54322/postgres']) {
      assert.doesNotThrow(() => assertLocalHost('x', url), url);
    }
  });
  it('refuses hosted, look-alike, userinfo-spoofed and malformed URLs', () => {
    for (const url of HOSTILE) assert.throws(() => assertLocalHost('x', url), /host is|not a valid URL/, url);
  });
});

describe('assertLocalEndpoint also checks the protocol', () => {
  it('refuses https on loopback (a TLS forward to a hosted project)', () => {
    assert.throws(() => assertLocalEndpoint('API', 'https://127.0.0.1:54321', ['http:']), /uses "https:"/);
    assert.doesNotThrow(() => assertLocalEndpoint('API', 'http://127.0.0.1:54321', ['http:']));
  });
  it('refuses a database URL that is not a postgres URL', () => {
    assert.throws(() => assertLocalEndpoint('DB', 'http://127.0.0.1:54322', ['postgresql:', 'postgres:']), /uses "http:"/);
    assert.doesNotThrow(() => assertLocalEndpoint('DB', 'postgres://u:p@localhost:54322/postgres', ['postgresql:', 'postgres:']));
  });
});

describe('resolveLocalEnv refuses a non-local endpoint before returning anything', () => {
  const base = {
    E2E_DB_URL: 'postgresql://postgres:pw@127.0.0.1:54322/postgres',
    E2E_SUPABASE_URL: 'http://127.0.0.1:54321',
    E2E_SUPABASE_ANON_KEY: 'anon',
    E2E_SUPABASE_SERVICE_KEY: 'service',
  };
  it('resolves an all-loopback configuration', () => {
    const env = resolveLocalEnv({ ...base });
    assert.equal(env.backendUrl, 'http://127.0.0.1:3000');
  });
  it('refuses each endpoint in turn', () => {
    assert.throws(() => resolveLocalEnv({ ...base, E2E_DB_URL: 'postgresql://u:p@db.abc.supabase.co:5432/postgres' }), /Database host/);
    assert.throws(() => resolveLocalEnv({ ...base, E2E_SUPABASE_URL: 'https://abc.supabase.co' }), /Supabase API host/);
    assert.throws(() => resolveLocalEnv({ ...base, E2E_SUPABASE_URL: 'https://127.0.0.1:54321' }), /uses "https:"/);
    assert.throws(() => resolveLocalEnv({ ...base, E2E_BACKEND_URL: 'https://api.example.com' }), /Backend host/);
    assert.throws(() => resolveLocalEnv({ ...base, APP_URL: 'https://app.example.com' }), /Portal host/);
  });
});

describe('the database name cannot smuggle in a connection string', () => {
  it('accepts a plain name and refuses one that libpq would parse as host=... options', () => {
    assert.equal(assertDbName('postgres'), 'postgres');
    assert.equal(assertDbName('e2e_db_1'), 'e2e_db_1');
    for (const name of ['host=203.0.113.9 port=2', 'a b', 'x=y', '', 'db;drop', '-h']) {
      assert.throws(() => assertDbName(name), /Database name/, name);
    }
  });
  it('resolveLocalEnv refuses a loopback URL whose path carries a remote host', () => {
    const env = {
      E2E_DB_URL: 'postgresql://u:***@127.0.0.1:54322/host=203.0.113.9 port=2',
      E2E_SUPABASE_URL: 'http://127.0.0.1:54321', E2E_SUPABASE_ANON_KEY: 'anon', E2E_SUPABASE_SERVICE_KEY: 'service',
    };
    assert.throws(() => resolveLocalEnv(env), /Database name/);
  });
});
