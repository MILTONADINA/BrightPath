/**
 * Static guard over apps/portal/e2e/fee-payment-flow.spec.ts.
 *
 * Playwright specs cannot run in a unit pass — they need Chromium and a served
 * app — so nothing at unit level could tell whether the finance money-path
 * suite still had a real precondition. That gap is how the spec came to
 * fabricate a session by writing `localStorage['sb-auth-token']` (a key
 * supabase-js never reads), get bounced to /auth on every navigation, and then
 * either take a bare, message-less `test.skip()` or assert "no page errors"
 * against the LOGIN page while claiming to cover /finance/invoices and
 * /finance/payments. Four money-path tests reported skipped-or-green having
 * checked nothing, and no cheap check existed to notice.
 *
 * These assertions read the spec as text and enforce the shape that makes its
 * result trustworthy — the same rule require-api.ts applies to the security
 * suite, for the session precondition instead of the API one:
 *
 *  1. No fabricated session. The suite signs in through auth.fixture or it
 *     does not claim authenticated coverage at all.
 *  2. Every skip carries a NOT VERIFIED message; a bare `test.skip()` is
 *     banned outright.
 *  3. Under E2E_REQUIRE_API the missing precondition FAILS instead of
 *     skipping — both at group scope (credentials absent) and per test
 *     (signed in but redirected away).
 *  4. Every authenticated test routes through the guard BEFORE it asserts.
 */

import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

/**
 * `import.meta.url` is not a file: URL under Vite's transform, so the spec is
 * located from the working directory, which is apps/portal when vitest runs
 * from the package and the repo root when invoked from there.
 */
function resolveSpecPath(): string {
  const candidates = [
    path.resolve(process.cwd(), 'e2e', 'fee-payment-flow.spec.ts'),
    path.resolve(process.cwd(), 'apps', 'portal', 'e2e', 'fee-payment-flow.spec.ts'),
  ];
  return candidates.find((candidate) => existsSync(candidate)) ?? candidates[0];
}

const SPEC_PATH = resolveSpecPath();

/**
 * Analyse code, not prose. The spec's own header quotes the very patterns
 * these checks look for (`test.skip(); return;`, the fabricated
 * `localStorage['sb-auth-token']`), so the explanation of the bug must not be
 * mistaken for the bug. Block comments go entirely; only whole-line `//`
 * comments are removed, so URLs inside code survive.
 */
function withoutComments(text: string): string {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter((line) => !line.trimStart().startsWith('//'))
    .join('\n');
}

const RAW = existsSync(SPEC_PATH) ? readFileSync(SPEC_PATH, 'utf8') : '';
const SOURCE = withoutComments(RAW);

/** One chunk per `test('...')` declaration, in file order. */
function testBlocks(): { title: string; body: string }[] {
  const starts = [...SOURCE.matchAll(/^\s*test\(\s*[`'"]([^`'"]*)/gm)];
  return starts.map((match, index) => {
    const from = match.index ?? 0;
    const to = starts[index + 1]?.index ?? SOURCE.length;
    return { title: match[1], body: SOURCE.slice(from, to) };
  });
}

/** The tests that need a real session — they take the authedPage fixture. */
function authenticatedBlocks(): { title: string; body: string }[] {
  return testBlocks().filter((block) => block.body.includes('authedPage'));
}

describe('fee-payment-flow.spec.ts cannot silently skip the money path', () => {
  it('finds the spec and the authenticated tests it guards', () => {
    // A rename or refactor that empties this list would make every assertion
    // below vacuously true — the exact failure mode being guarded against.
    expect(existsSync(SPEC_PATH)).toBe(true);
    expect(authenticatedBlocks().length).toBeGreaterThanOrEqual(4);
  });

  it('never fabricates a session in localStorage', () => {
    // `sb-auth-token` is not a key supabase-js reads, and even the real
    // `sb-<ref>-auth-token` injected directly leaves AuthContext at user=null,
    // so the portal redirects and the suite verifies the login page.
    expect(/localStorage\.setItem\(\s*[`'"]sb-/.test(SOURCE)).toBe(false);
  });

  it('signs in through the real auth fixture', () => {
    expect(SOURCE).toMatch(/from\s+['"]\.\/auth\.fixture['"]/);
  });

  it('never skips with a bare, message-less test.skip()', () => {
    // `if (page.url().includes('/auth')) { test.skip(); return; }` reported
    // "skipped" with no reason, so nobody could tell the money-path checks had
    // never run.
    expect(/\btest\.skip\(\s*\)/.test(SOURCE)).toBe(false);
  });

  it('labels every skip NOT VERIFIED rather than "skipping"', () => {
    const skips = [...SOURCE.matchAll(/\btest\.skip\(/g)];
    expect(skips.length).toBeGreaterThanOrEqual(2);
    for (const skip of skips) {
      // Window both ways: the message is sometimes the literal argument and
      // sometimes a const declared just above the call.
      const at = skip.index ?? 0;
      const call = SOURCE.slice(Math.max(0, at - 800), at + 400);
      expect(
        /NOT[_ ]VERIFIED/.test(call),
        `a test.skip() near offset ${at} carries no NOT VERIFIED text`,
      ).toBe(true);
    }
    expect(SOURCE).toContain("type: 'not-verified'");
  });

  it('does not skip the group when E2E_REQUIRE_API demands real coverage', () => {
    // Group-scope skip is credential-gated AND disabled under the flag: with
    // E2E_REQUIRE_API=true and no credentials the auth fixture must throw, so
    // the absence of coverage surfaces as a failure instead of a skip.
    expect(SOURCE).toMatch(/test\.skip\(\s*\n?\s*!HAS_E2E_CREDENTIALS\s*&&\s*!API_REQUIRED/);
  });

  it('fails loudly when a signed-in run is redirected away from finance', () => {
    const guard = SOURCE.slice(SOURCE.indexOf('function requireFinanceView'));
    expect(guard).toMatch(/if\s*\(\s*API_REQUIRED\s*\)\s*\{?\s*\n?\s*throw new Error/);
    expect(SOURCE).toMatch(/from\s+['"]\.\/require-api['"]/);
  });

  it('guards every authenticated test before it asserts', () => {
    expect(authenticatedBlocks().length).toBeGreaterThan(0);
    for (const { title, body } of authenticatedBlocks()) {
      const guardAt = body.indexOf('requireFinanceView(');
      expect(
        guardAt,
        `"${title}" never calls requireFinanceView() — a redirect to /auth would ` +
          `make it assert about the login page`,
      ).not.toBe(-1);

      const firstAssertion = body.indexOf('expect(');
      if (firstAssertion !== -1) {
        expect(
          guardAt < firstAssertion,
          `"${title}" asserts before its requireFinanceView() guard runs`,
        ).toBe(true);
      }
    }
  });
});
