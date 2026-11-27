import { readFileSync, readdirSync, statSync } from 'fs';
import { join, relative } from 'path';
import {
  EDGE_FUNCTION_REGISTRY,
  edgeInvocationAdmitted,
  registrationFor,
} from './edge-function-registry.helper';

const BACKEND = join(__dirname, '..', '..');
const SRC = join(BACKEND, 'src');

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (p.endsWith('.ts') && !p.endsWith('.spec.ts')) out.push(p);
  }
  return out;
}

const SOURCES = walk(SRC).map((p) => ({
  rel: relative(BACKEND, p),
  text: readFileSync(p, 'utf8'),
}));

describe('FR-011 / US-73.4 retained Edge Functions have a release ID and explicit callers', () => {
  it('release IDs are unique and stable-shaped', () => {
    const ids = EDGE_FUNCTION_REGISTRY.map((r) => r.release_id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids)
      expect(id).toMatch(/^EDGE\.[A-Z0-9_]+\.(R\d+|UNRELEASED)$/);
  });

  it('a RETAINED function admits only the backend with a server-derived tenant gate', () => {
    expect(
      Array.from(
        EDGE_FUNCTION_REGISTRY.filter((x) => x.retention === 'RETAINED'),
      ).length,
    ).toBeGreaterThan(0);
    for (const r of EDGE_FUNCTION_REGISTRY.filter(
      (x) => x.retention === 'RETAINED',
    )) {
      expect(r.callers).toEqual(['backend']);
      expect(r.tenant_gate).toBe('server_derived_tenant');
      expect(edgeInvocationAdmitted(r.name, 'backend')).toBe(true);
      expect(edgeInvocationAdmitted(r.name, 'provider:any')).toBe(false);
    }
  });

  it('provider webhooks are not retained (O-55-6) and unknown functions admit nobody', () => {
    for (const name of [
      'mpesa-webhook',
      'mtn-webhook',
      'airtel-webhook',
      'stripe-webhook',
      'whatsapp-webhook',
    ]) {
      expect(registrationFor(name)?.retention).toBe('NOT_RETAINED');
      expect(edgeInvocationAdmitted(name, 'backend')).toBe(false);
    }
    expect(
      edgeInvocationAdmitted('get-integration-credentials', 'backend'),
    ).toBe(false);
  });

  it('every backend functions.invoke call site is registered for that function', () => {
    const invoking = SOURCES.filter((s) =>
      /functions\s*\.invoke\(/.test(s.text),
    );
    expect(invoking.length).toBeGreaterThan(0);
    for (const s of invoking) {
      const names = [
        ...s.text.matchAll(
          /['"]((?:send|get|create|process|generate)-[a-z-]+)['"]/g,
        ),
      ]
        .map((m) => m[1])
        .filter((n) => registrationFor(n) !== null || /^send-/.test(n));
      for (const name of names) {
        const reg = registrationFor(name);
        expect({ file: s.rel, name, retained: reg?.retention }).toEqual({
          file: s.rel,
          name,
          retained: 'RETAINED',
        });
        expect(reg?.backend_call_sites).toContain(s.rel);
      }
    }
  });
});

/**
 * FR-012 sweep: a backend supabase-js storage/RPC/invoke/table-write call must
 * have its resolved result bound (assigned, returned or passed on) so its
 * `{ error }` can be inspected. A bare `await client.storage.from(b).remove(x);`
 * or a floating `client.rpc(...)` statement silently swallows a resolved error.
 */
const SUPABASE_CALL =
  /\.storage\s*\.from\(|\.functions\s*\.invoke\(|\.rpc\(|\.from\(\s*['"`][\w-]+['"`]\s*\)\s*\.(?:insert|update|upsert|delete)\(/;
const STATEMENT_START =
  /^[ \t]*(?:void\s+)?(?:await\s+)?[A-Za-z_$][\w$]*(?:\.|\s*\n\s*\.)/gm;

function unboundSupabaseCalls(
  sources: ReadonlyArray<{ rel: string; text: string }>,
): string[] {
  const offenders: string[] = [];
  for (const { rel, text } of sources) {
    for (const m of text.matchAll(STATEMENT_START)) {
      const start = m.index ?? 0;
      const before = text.slice(0, start).trimEnd();
      // Bound results: assignment, argument, return, ternary, chained.
      if (/[=(,:?.]$/.test(before) || before.endsWith('return')) continue;
      const stmt = text.slice(start, text.indexOf(';', start));
      if (stmt.includes('=>') || stmt.includes('\n\n')) continue;
      if (
        SUPABASE_CALL.test(stmt) &&
        !/prisma|\$queryRaw|\$executeRaw/.test(stmt)
      ) {
        offenders.push(`${rel}:${text.slice(0, start).split('\n').length}`);
      }
    }
  }
  return offenders;
}

describe('FR-012 every backend Supabase call inspects its resolved result', () => {
  it('no backend Supabase call statement discards its result', () => {
    expect(unboundSupabaseCalls(SOURCES)).toEqual([]);
  });

  it('the sweep detects a discarded result (mutation proof)', () => {
    expect(
      unboundSupabaseCalls([
        {
          rel: 'a.ts',
          text: "async function f(c) {\n  await c.storage.from('b').remove(['x']);\n}\n",
        },
        { rel: 'b.ts', text: "function g(c) {\n  c.rpc('fn', {});\n}\n" },
        {
          rel: 'c.ts',
          text: "async function h(c) {\n  const { error } = await c.storage.from('b').remove(['x']);\n}\n",
        },
      ]),
    ).toEqual(['a.ts:2', 'b.ts:2']);
  });
});
