import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { bindAccount, writeSecretFile } from './accounts.ts';
import type { LocalEnv } from './local-env.ts';
import { ensureAuthUser, parseRows, psqlEnv, q, requireUuid, uuidOrNull } from './seed-io.ts';

const UUID = '3f2b8c1e-9a4d-4e57-8b21-0c6d5a7e9f10';

describe('psql row parsing keeps column positions', () => {
  it('keeps an empty first column instead of shifting the others left', () => {
    assert.deepEqual(parseRows('\t' + UUID + '\n'), [['', UUID]]);
    assert.deepEqual(parseRows('a\t\tc\r\n'), [['a', '', 'c']]);
  });
});

describe('identity values are never silently empty', () => {
  it('writes a tenant-wide row only for null, and throws for an empty or malformed id', () => {
    assert.equal(uuidOrNull('org', null), 'null');
    assert.equal(uuidOrNull('org', UUID), `'${UUID}'`);
    assert.throws(() => uuidOrNull('org', ''), /not a UUID/);
    assert.throws(() => uuidOrNull('org', "x'; drop table profiles; --"), /not a UUID/);
  });
  it('refuses to bind an account to an empty user id', () => {
    const draft = { key: 'A.admin', role: 'admin', tenant: 'A', school: 's1', email: 'e@e2e.brightpath.test', password: 'p' } as const;
    assert.throws(() => bindAccount(draft, ''), /empty string/);
    assert.equal(bindAccount(draft, UUID).userId, UUID);
    assert.equal(requireUuid('x', UUID), UUID);
  });
});

describe('q() quotes a SQL literal', () => {
  it('doubles single quotes so a value cannot end the literal', () => {
    assert.equal(q('plain'), "'plain'");
    assert.equal(q("o'brien"), "'o''brien'");
    assert.equal(q("x'; drop table profiles; --"), "'x''; drop table profiles; --'");
    assert.equal(q(''), "''");
  });
});

const ENV: LocalEnv = {
  apiUrl: 'http://127.0.0.1:54321', dbUrl: 'postgresql://u:p@127.0.0.1:54322/postgres', backendUrl: 'http://127.0.0.1:3000',
  portalUrl: 'http://localhost:8080', anonKey: 'anon', serviceKey: 'service', publishableKey: 'pub',
};

async function withFetch<T>(replies: { status: number; body: unknown }[], run: (calls: { url: string; method?: string }[]) => Promise<T>): Promise<T> {
  const original = globalThis.fetch;
  const calls: { url: string; method?: string }[] = [];
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(input), method: init?.method });
    const reply = replies.shift();
    if (!reply) throw new Error('unexpected extra request');
    return new Response(JSON.stringify(reply.body), { status: reply.status });
  }) as typeof fetch;
  try {
    return await run(calls);
  } finally {
    globalThis.fetch = original;
  }
}

describe('ensureAuthUser', () => {
  it('returns the id of a newly created user without any database lookup', async () => {
    const id = await withFetch([{ status: 200, body: { id: UUID } }], (calls) =>
      ensureAuthUser(ENV, 'a@e2e.brightpath.test', 'pw', () => { throw new Error('no lookup expected'); }).then((got) => {
        assert.equal(calls.length, 1);
        return got;
      }));
    assert.equal(id, UUID);
  });
  it('resets the password of an existing user and returns that id', async () => {
    const id = await withFetch([{ status: 422, body: {} }, { status: 200, body: {} }], async (calls) => {
      const got = await ensureAuthUser(ENV, 'a@e2e.brightpath.test', 'pw', () => UUID);
      assert.equal(calls[1].method, 'PUT');
      assert.ok(calls[1].url.endsWith(`/auth/v1/admin/users/${UUID}`));
      return got;
    });
    assert.equal(id, UUID);
  });
  it('fails when the user can be neither created nor found, and when the reset is refused', async () => {
    await withFetch([{ status: 500, body: {} }], async () => {
      await assert.rejects(ensureAuthUser(ENV, 'a@e2e.brightpath.test', 'pw', () => undefined), /Could not create auth user \(HTTP 500\)/);
    });
    await withFetch([{ status: 422, body: {} }, { status: 400, body: {} }], async () => {
      await assert.rejects(ensureAuthUser(ENV, 'a@e2e.brightpath.test', 'pw', () => UUID), /Could not reset auth user password \(HTTP 400\)/);
    });
  });
});

describe('the credentials file is never group- or world-readable', () => {
  it('is created 0600 even under umask 0, and replaces a looser file left by an earlier run', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'bp-accounts-'));
    const target = path.join(dir, 'accounts.json');
    const previous = process.umask(0);
    try {
      writeSecretFile(target, '{"a":1}');
      assert.equal(statSync(target).mode & 0o777, 0o600);
      writeFileSync(target, 'old', { mode: 0o644 });
      writeSecretFile(target, '{"a":2}');
      assert.equal(statSync(target).mode & 0o777, 0o600);
      assert.equal(readFileSync(target, 'utf8'), '{"a":2}');
    } finally {
      process.umask(previous);
    }
  });
});

describe('the psql child cannot be redirected by the caller\'s shell', () => {
  it('drops every PG* variable and keeps only the password the seed chose', () => {
    const env = psqlEnv({ PATH: '/bin', PGHOSTADDR: '10.0.0.9', PGSERVICE: 'prod', PGSSLMODE: 'require', pghost: 'x', PGPASSWORD: 'caller', HOME: '/h' }, 'seed-pw');
    assert.deepEqual(env, { PATH: '/bin', HOME: '/h', PGPASSWORD: 'seed-pw' });
  });
});

describe('Auth users outside the e2e domain are never created or reset', () => {
  it('throws before any request is made', async () => {
    await assert.rejects(ensureAuthUser(ENV, 'someone@school.example', 'pw', () => undefined), /Refusing/);
  });
});
