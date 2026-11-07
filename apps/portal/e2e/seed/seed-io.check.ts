import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { NULL_TENANT, mirrorTenantProblem } from './tenant-scope.ts';
import { bindAccount, writeSecretFile } from './accounts.ts';
import type { LocalEnv } from './local-env.ts';
import { api, ensureAuthUser, gotrue, firstId, parseRows, provisioningKey, psqlArgs, psqlEnv, q, requireUuid, sql, uuidOrNull } from './seed-io.ts';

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

type Call = { url: string; method?: string; redirect?: RequestRedirect; headers: Record<string, string> };

async function withFetch<T>(replies: { status: number; body: unknown }[], run: (calls: Call[]) => Promise<T>): Promise<T> {
  const original = globalThis.fetch;
  const calls: Call[] = [];
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(input), method: init?.method, redirect: init?.redirect, headers: { ...(init?.headers as Record<string, string> | undefined) } });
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

describe('the psql child ignores startup files and a smuggled database name', () => {
  it('passes -X first and drops PSQLRC with the PG* variables', () => {
    assert.equal(psqlArgs('postgresql://u:***@127.0.0.1:54322/postgres', 'select 1')[0], '-X');
    assert.deepEqual(psqlEnv({ PATH: '/bin', PSQLRC: '/tmp/evil.psqlrc', psqlrc: 'x' }, 'pw').PSQLRC, undefined);
    assert.equal(psqlEnv({ PSQLRC: '/tmp/evil.psqlrc' }, 'pw').PSQLRC, undefined);
  });
  it('refuses a URL whose path would override -h through libpq', () => {
    assert.throws(() => psqlArgs('postgresql://u:***@127.0.0.1/host=203.0.113.9 port=2', 'select 1'), /Database name/);
    const args = psqlArgs('postgresql://u:***@127.0.0.1:54322/postgres', 'select 1');
    assert.equal(args[args.indexOf('-d') + 1], 'postgres');
  });
});

describe('psql prints result rows only, not command tags', () => {
  it('passes -q so a delete ... returning id yields one line per row', () => {
    const args = psqlArgs('postgresql://u:***@127.0.0.1:54322/postgres', 'delete from t returning id');
    assert.ok(args.includes('-q'));
    assert.ok(args.indexOf('-q') < args.indexOf('-c'));
  });
});

describe('a NULL tenant_id survives psql output parsing and gets its own message', () => {
  it('goes through parseRows as the marker, not as a dropped empty line', () => {
    const rows = parseRows(`${NULL_TENANT}\n`);
    assert.equal(rows[0]?.[0], NULL_TENANT);
    assert.match(mirrorTenantProblem(rows[0]?.[0], UUID, 'A.parent') ?? '', /no tenant_id/);
    assert.equal(parseRows('\n')[0]?.[0], undefined, 'an empty line is dropped, which is why the query selects a marker');
  });
});

describe('ids read back from the database are UUIDs before they reach a URL or a SQL literal', () => {
  it('firstId returns undefined for no row, the id for a UUID, and throws for anything else', () => {
    assert.equal(firstId('x', []), undefined);
    assert.equal(firstId('x', [[UUID, 'other']]), UUID);
    assert.throws(() => firstId('stored year id', [['']]), /stored year id is not a UUID/);
    assert.throws(() => firstId('x', [["1'; drop table profiles; --"]]), /not a UUID/);
  });
  it('ensureAuthUser refuses a CREATED id that is not a UUID, before it is returned', async () => {
    await withFetch([{ status: 200, body: { id: "1'; drop table profiles; --" } }], async () => {
      await assert.rejects(ensureAuthUser(ENV, 'a@e2e.brightpath.test', 'pw', () => undefined), /created auth user id is not a UUID/);
    });
  });
  it('ensureAuthUser refuses a looked-up id that is not a UUID before it builds the PUT url', async () => {
    await withFetch([{ status: 422, body: {} }], async (calls) => {
      await assert.rejects(ensureAuthUser(ENV, 'a@e2e.brightpath.test', 'pw', () => '../../admin/users'), /stored auth user id is not a UUID/);
      assert.equal(calls.length, 1, 'only the create attempt was made; no PUT with a hostile path');
    });
  });
});

describe('every HTTP call re-asserts the local host and refuses redirects', () => {
  it('api and gotrue throw for a non-local URL before any request is made', async () => {
    await withFetch([{ status: 200, body: {} }], async (calls) => {
      await assert.rejects(api({ ...ENV, backendUrl: 'https://example.com' }, 'tok', 'GET', '/x'), /Backend/);
      await assert.rejects(gotrue({ ...ENV, apiUrl: 'https://example.com' }, '/auth/v1/x', {}), /Auth API/);
      assert.equal(calls.length, 0);
    });
  });
  it('sets redirect: error so a 3xx cannot leave the validated host', async () => {
    await withFetch([{ status: 200, body: {} }, { status: 200, body: {} }], async (calls) => {
      await api(ENV, 'tok', 'GET', '/x');
      await gotrue(ENV, '/auth/v1/x', {});
      assert.deepEqual(calls.map((c) => c.redirect), ['error', 'error']);
    });
  });
});

describe('staff provisioning carries its own Idempotency-Key, so the seed never deletes audit rows', () => {
  it('provisioningKey is fresh per call', () => {
    const a = provisioningKey();
    assert.match(a, /^e2e-roles-[0-9a-f-]{36}$/);
    assert.notEqual(a, provisioningKey());
  });
  it('api forwards extra headers and keeps the bearer token', async () => {
    await withFetch([{ status: 201, body: {} }], async (calls) => {
      await api(ENV, 'tok', 'POST', '/staff', {}, { 'Idempotency-Key': 'k-1' });
      assert.equal(calls[0].headers['Idempotency-Key'], 'k-1');
      assert.equal(calls[0].headers.Authorization, 'Bearer tok');
    });
  });
});

describe('sql() re-asserts the local-host guard itself', () => {
  it('refuses a non-loopback database before spawning psql', () => {
    const hosted = { dbUrl: 'postgresql://postgres:x@db.example.supabase.co:5432/postgres' } as LocalEnv;
    assert.throws(() => sql(hosted, 'select 1'), /Database host is "db\.example\.supabase\.co"/);
  });
});
