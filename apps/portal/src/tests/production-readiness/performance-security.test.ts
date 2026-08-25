/**
 * Production Readiness — Performance & Security
 *
 * WHAT USED TO BE IN THIS FILE, AND WHY MOST OF IT IS GONE
 *
 * Ten of the twelve tests here could not fail, and three of those executed no
 * assertion at all. Every one of them talked to `@/lib/auth/supabase-client`,
 * which each portal suite replaces with a mock (src/tests/setup/setup-tests.ts:800):
 *
 *   - "Query Performance" (3 tests) timed `supabase.from(...).select(...)` and
 *     asserted `duration < 2000`. The mock resolves synchronously, so all three
 *     measured how long it takes to build an object — roughly 0 ms — and would
 *     stay green if every real query took a minute. `expect(error).toBeNull()`
 *     asserted the mock's hardcoded `error: null`.
 *   - "Data Integrity" (3 tests) asserted `expect(rows).toBeDefined()` on the
 *     mock's `[]`, and the one loop body sat inside `rows?.forEach(...)` over
 *     that empty array, so it never ran. `!inner` join syntax in the select
 *     string was ignored by the mock entirely.
 *   - "should not expose sensitive data in responses" ran `expect(settings)
 *     .toBeDefined()` inside `if (settings)` — the mock returns null, so the
 *     body never executed. Zero assertions, green.
 *   - "should validate audit log creation" was a `forEach` over `[]`. Zero
 *     assertions, green.
 *   - "should validate edge function availability" asserted `data || error` is
 *     defined against a mock that always returns `data`. No function was called.
 *   - "should enforce unique constraints on admission numbers" guarded on
 *     `students.length > 1` over `[]`, so its uniqueness comparison never ran;
 *     had it run, it compared a mock array to a Set built from that same array.
 *
 * They also read business tables straight from the Supabase client, which
 * CLAUDE.md rule 3 forbids, so "fixing them in place" would have meant building
 * the thing the architecture rules prohibit.
 *
 * WHERE THOSE INVARIANTS ARE ACTUALLY ENFORCED
 *
 *   - Unique admission / invoice numbers per tenant: Postgres unique indexes
 *     `students_tenant_id_admission_number_key`
 *     (supabase/migrations/20260117000000_baseline.sql:10177) and
 *     `invoices_tenant_id_invoice_number_key` (same file:9004), mirrored in
 *     backend/prisma/schema.prisma:4755.
 *   - Referential integrity: foreign keys declared in the same baseline —
 *     grades_student_id_fkey (:11973), grades_assessment_id_fkey (:11964),
 *     payments_invoice_id_fkey (:12642). A jsdom test has no database and
 *     cannot observe any of them.
 *   - RLS: the Supabase advisor regression gate,
 *     .github/workflows/schema-validation.yml:109 (fail-closed — it errors out
 *     when SUPABASE_PROJECT_REF / SUPABASE_ACCESS_TOKEN are unset instead of
 *     skipping), running scripts/check-supabase-advisor.mjs.
 *   - Deployed edge-function reachability: post-deploy smoke, not a unit test —
 *     .github/workflows/post-deploy-smoke.yml.
 *
 * WHAT A PORTAL UNIT TEST CAN HONESTLY PROVE — and what is below
 *
 * Real portal modules, imported and driven with controlled inputs, plus two
 * scans of real source on disk:
 *   1. the retry/backoff policy of the React Query client the app ships
 *      (src/lib/queryClient.ts, wired at src/AuthenticatedApplication.tsx:39) —
 *      the portal's own bound on request volume over a flaky 3G link;
 *   2. the page-walking helpers in src/lib/api/pagination.ts, which decide
 *      whether an export silently loses rows;
 *   3. src/lib/services/edgeFunctionService.ts, which is the only place the
 *      "supabase-js resolves with { error } and never throws" trap is caught,
 *      and the place idempotency keys are attached to money-moving calls;
 *   4. that no portal source file reaches a tenant-confidential table through
 *      the Supabase client;
 *   5. that the vacuous session-gated shape has not come back into this file.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import * as ts from 'typescript';
import { queryClient } from '@/lib/queryClient';
import { fetchAllNumberedRows, type PageMeta, type PageResponse } from '@/lib/api/pagination';
import {
  invokeEdgeFunction,
  initiateMpesaPayment,
  processBankTransfer,
} from '@/lib/services/edgeFunctionService';
import { supabase } from '@/lib/auth/supabase-client';

/**
 * File-local client mock. The global one (setup-tests.ts:800) hardcodes
 * `functions.invoke` to resolve `{ data, error: null }`, which makes the
 * failure path — the one that matters — unreachable.
 */
vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: { functions: { invoke: vi.fn() } },
}));

const invokeMock = supabase.functions.invoke as unknown as ReturnType<typeof vi.fn>;

/**
 * Tables whose rows are tenant-confidential: money, marks, and the identities
 * they belong to. Row Level Security in Postgres is the last line of defence
 * for these, but the portal's own responsibility is the first one — never
 * reach them through the Supabase client, because that path carries only the
 * caller's anon/user JWT and bypasses every guard the NestJS API applies.
 */
const SENSITIVE_TABLES = [
  'mpesa_settings',
  'payments',
  'invoices',
  'grades',
  'students',
] as const;

/**
 * apps/portal/src on disk. `import.meta.url` is not a file: URL under Vite's
 * transform, so the root is derived from the working directory instead — which
 * is apps/portal when vitest runs from the package, and the repo root when it
 * is invoked from there. readdirSync throws loudly if neither resolves.
 */
function resolvePortalSrc(): string {
  const fromPackage = path.resolve(process.cwd(), 'src');
  const fromRepoRoot = path.resolve(process.cwd(), 'apps/portal/src');
  return existsSync(fromPackage) ? fromPackage : fromRepoRoot;
}
const PORTAL_SRC = resolvePortalSrc();

/**
 * `tests` holds suites that legitimately drive a mocked client;
 * `integrations/supabase` is generated and off-limits per CLAUDE.md rule 4.
 */
const SKIPPED_DIR_NAMES = new Set(['tests', 'node_modules', '__snapshots__']);
const GENERATED_SUPABASE_DIR = path.join('integrations', 'supabase');

function collectPortalSourceFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!SKIPPED_DIR_NAMES.has(entry.name)) collectPortalSourceFiles(full, acc);
      continue;
    }
    if (!/\.tsx?$/.test(entry.name)) continue;
    if (/\.(test|spec)\.tsx?$/.test(entry.name)) continue;
    if (full.includes(GENERATED_SUPABASE_DIR)) continue;
    acc.push(full);
  }
  return acc;
}

/**
 * Doc comments in caseTransformer.ts and types/models illustrate the old
 * direct-Supabase style. They ship no code, so they must not be flagged.
 */
function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1');
}

function hasVacuousSessionReturn(source: string): boolean {
  const file = ts.createSourceFile(
    'candidate.ts',
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  );
  let found = false;
  const visit = (node: ts.Node) => {
    if (ts.isIfStatement(node)) {
      const condition = node.expression.getText(file).replace(/\s+/g, '');
      const guardedSession =
        condition === '!session.session' || condition === '!session?.session';
      const branch = node.thenStatement;
      const returnsImmediately =
        ts.isReturnStatement(branch) ||
        (ts.isBlock(branch) &&
          branch.statements.length === 1 &&
          ts.isReturnStatement(branch.statements[0]));
      if (guardedSession && returnsImmediately) found = true;
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

/**
 * Matches `.from('payments')` on any receiver, not just an identifier literally
 * named `supabase` — aliasing the client into a local variable is the obvious
 * way this rule would otherwise be sidestepped.
 */
const DIRECT_TABLE_ACCESS = new RegExp(
  String.raw`\.from\(\s*['"\`](?:${SENSITIVE_TABLES.join('|')})['"\`]`,
);

/** Numbered-page envelope exactly as the NestJS list endpoints return it. */
function numberedPage(rows: number[], meta: PageMeta): PageResponse<number[]> {
  return { data: { data: rows, meta } };
}

describe('Production Readiness: Performance & Security', () => {
  describe('Query Performance', () => {
    // Measuring latency against a mocked client measures the mock. What the
    // portal actually owns is how many requests it is willing to generate for
    // one query, and how long it waits between them — the difference between a
    // slow page and a retry storm on a 2 GB Android over 3G.
    const defaults = queryClient.getDefaultOptions();

    it('bounds retries so one failing query cannot become an unbounded request storm', () => {
      // Vacuity guard: if `retry` is ever replaced by a boolean/number the cast
      // below would silently make every assertion pass on `undefined`.
      expect(typeof defaults.queries?.retry).toBe('function');
      const shouldRetry = defaults.queries?.retry as (
        failureCount: number,
        error: unknown,
      ) => boolean;

      const serverError = { status: 500, message: 'upstream unavailable' };
      const networkError = new Error('Network Error');
      // Axios (src/lib/api/backend-api-client.ts) nests the code as
      // `error.response.status`, so an HTTP failure from the NestJS API does
      // NOT hit the 4xx short-circuit below — it takes this bounded path. The
      // ceiling therefore has to hold for every error shape, not just the ones
      // the short-circuit recognises.
      const axiosForbidden = { response: { status: 403 } };

      // Discriminating: retries do happen, so the refusals below are a bound.
      expect(shouldRetry(0, serverError)).toBe(true);
      expect(shouldRetry(2, serverError)).toBe(true);
      expect(shouldRetry(0, networkError)).toBe(true);

      // The hard ceiling — four attempts total, whatever the error looks like.
      expect(shouldRetry(3, serverError)).toBe(false);
      expect(shouldRetry(3, networkError)).toBe(false);
      expect(shouldRetry(3, axiosForbidden)).toBe(false);
      expect(shouldRetry(50, networkError)).toBe(false);
    });

    it('stops immediately on a client error that exposes its status', () => {
      const shouldRetry = defaults.queries?.retry as (
        failureCount: number,
        error: unknown,
      ) => boolean;

      // 4xx means "this request is wrong" — repeating it burns the user's data
      // bundle and, on a rate-limited endpoint, deepens the lockout.
      for (const status of [400, 401, 403, 404, 409, 422, 429]) {
        expect(shouldRetry(0, { status }), `HTTP ${status} must not be retried`).toBe(false);
      }
      // Discriminating: 5xx on the same shape still retries, so the loop above
      // is about the status class and not about the shape being unrecognised.
      for (const status of [500, 502, 503]) {
        expect(shouldRetry(0, { status }), `HTTP ${status} should be retried`).toBe(true);
      }
    });

    it('caps retry backoff instead of doubling forever', () => {
      expect(typeof defaults.queries?.retryDelay).toBe('function');
      const delay = defaults.queries?.retryDelay as (
        attemptIndex: number,
        error: unknown,
      ) => number;
      const error = new Error('Network Error');

      expect(delay(0, error)).toBe(1000);
      expect(delay(1, error)).toBe(2000);
      expect(delay(4, error)).toBe(16000);
      // Without the cap, attempt 50 would schedule a retry ~35 million years
      // out — the query never resolves and the spinner never stops.
      expect(delay(5, error)).toBe(30000);
      expect(delay(50, error)).toBe(30000);
    });

    it('never auto-retries a mutation', () => {
      // A retried POST is a second invoice, a second M-Pesa charge, a second
      // enrolment. Retrying writes is opt-in per mutation, never a default.
      expect(defaults.mutations?.retry).toBe(false);
    });
  });

  describe('Data Integrity', () => {
    // The portal-side integrity risk is not a dangling foreign key — Postgres
    // owns that — it is a paginated read that stops early and hands a report or
    // an export a partial list while looking successful.
    it('walks every numbered page and returns each row exactly once', async () => {
      const pages: Record<number, PageResponse<number[]>> = {
        1: numberedPage([1, 2], { hasMore: true, page: 1, limit: 2, total: 5 }),
        2: numberedPage([3, 4], { hasMore: true, page: 2, limit: 2, total: 5 }),
        3: numberedPage([5], { hasMore: false, page: 3, limit: 2, total: 5 }),
      };
      const requested: number[] = [];

      const rows = await fetchAllNumberedRows<number>((page) => {
        requested.push(page);
        return Promise.resolve(pages[page]);
      });

      expect(requested).toEqual([1, 2, 3]);
      expect(rows).toEqual([1, 2, 3, 4, 5]);
    });

    it('derives the stop condition from total/page/limit when the server omits hasMore', async () => {
      const pages: Record<number, PageResponse<number[]>> = {
        1: numberedPage([1, 2], { page: 1, limit: 2, total: 3 }),
        2: numberedPage([3], { page: 2, limit: 2, total: 3 }),
      };
      const requested: number[] = [];

      const rows = await fetchAllNumberedRows<number>((page) => {
        requested.push(page);
        return Promise.resolve(pages[page]);
      });

      // 1 * 2 < 3 → fetch page 2; 2 * 2 >= 3 → stop. Truncating after page 1
      // would silently drop row 3 from every export built on this helper.
      expect(requested).toEqual([1, 2]);
      expect(rows).toEqual([1, 2, 3]);
    });

    it('refuses to silently truncate when page metadata is missing or contradictory', async () => {
      // No meta at all: the helper cannot know whether more rows exist, so it
      // must fail rather than return a plausible-looking partial list.
      await expect(
        fetchAllNumberedRows<number>(() => Promise.resolve({ data: [1, 2] })),
      ).rejects.toThrow(/omitted authoritative page metadata/);

      // hasMore true, but the next page comes back empty — the server and its
      // metadata disagree; returning here would drop the remaining rows.
      await expect(
        fetchAllNumberedRows<number>((page) =>
          Promise.resolve(
            page === 1
              ? numberedPage([1, 2], { hasMore: true, page: 1, limit: 2, total: 9 })
              : numberedPage([], { hasMore: true, page: 2, limit: 2, total: 9 }),
          ),
        ),
      ).rejects.toThrow(/claimed more rows but returned an empty page/);

      // Server answered a different page than the one requested: accepting it
      // would duplicate some rows and skip others.
      await expect(
        fetchAllNumberedRows<number>((page) =>
          Promise.resolve(
            page === 1
              ? numberedPage([1], { hasMore: true, page: 1, limit: 1, total: 3 })
              : numberedPage([2], { hasMore: true, page: 7, limit: 1, total: 3 }),
          ),
        ),
      ).rejects.toThrow(/returned page 7 while page 2 was requested/);
    });
  });

  describe('Security Measures', () => {
    // This replaced a test called "should enforce RLS on all sensitive tables".
    // That one queried the Supabase client — which every portal suite replaces
    // with a mock in src/tests/setup/setup-tests.ts — and then asserted
    // `expect(true).toBe(true)` only when the mock happened to return nothing.
    // It touched no database and had no failing path, so it read as RLS
    // coverage while proving nothing. Database enforcement is verified against
    // a real database (Supabase advisors / scripts/audit-rls-policies.sql), not
    // from a jsdom unit test. What a portal unit test CAN prove is the half of
    // the guarantee the portal actually owns: sensitive tables are reached only
    // through the NestJS API, so no client-side code path can depend on RLS
    // alone. Scans real source on disk, so it fails the moment someone adds a
    // direct query.
    it('never reads sensitive tables through the Supabase client in portal source', () => {
      const files = collectPortalSourceFiles(PORTAL_SRC);

      // Vacuity guards: a wrong root path or an over-eager skip list would
      // otherwise make this pass by scanning nothing at all.
      expect(SENSITIVE_TABLES.length).toBeGreaterThan(0);
      expect(files.length).toBeGreaterThan(500);

      const violations: string[] = [];
      for (const file of files) {
        const lines = stripComments(readFileSync(file, 'utf8')).split('\n');
        lines.forEach((line, index) => {
          if (!DIRECT_TABLE_ACCESS.test(line)) return;
          const relative = path.relative(PORTAL_SRC, file);
          violations.push(`${relative}:${index + 1}: ${line.trim()}`);
        });
      }

      expect(violations).toEqual([]);
    });
  });

  describe('Tenant Isolation', () => {
    /**
     * These two used to call `supabase.auth.getSession()` and
     * `return` when there was no session — which, against the globally mocked
     * client, is always. Both returned before their first assertion and
     * reported PASS, for as long as they have existed. Even had they run, the
     * remaining assertion was `expect(student.id).toBeDefined()` inside a
     * `forEach` over an empty array.
     *
     * A portal unit test cannot verify database RLS: it has no database. What
     * the portal DOES control is that it never reaches for these tables
     * directly — which is the invariant asserted above, by scanning real source
     * rather than by talking to a mock. Real RLS enforcement is verified by the
     * Supabase advisor gate in .github/workflows/schema-validation.yml (now
     * fail-closed) and by the migrations that declare the policies.
     */
    it('has no vacuous session-gated assertions left in this file', () => {
      const source = readFileSync(new URL(import.meta.url).pathname, 'utf8');
      expect(hasVacuousSessionReturn(source)).toBe(false);
    });

    it.each([
      'if (!session.session) return;',
      'if (!session?.session) return;',
      'if ( ! session?.session ) { return; }',
    ])('the canary detects the vacuous guard variant: %s', (source) => {
      expect(hasVacuousSessionReturn(source)).toBe(true);
    });
  });

  describe('Edge Function Health', () => {
    // Reachability of a deployed function is a post-deploy smoke concern
    // (.github/workflows/post-deploy-smoke.yml). What the portal owns is the
    // wrapper every call site goes through: supabase-js RESOLVES with
    // `{ error }` rather than throwing, so a missing `if (error) throw` turns a
    // failed M-Pesa charge into a success path holding `null`.
    beforeEach(() => {
      invokeMock.mockReset();
    });

    it('surfaces an edge-function error instead of resolving with a null payload', async () => {
      invokeMock.mockResolvedValue({
        data: null,
        error: new Error('mpesa gateway timeout'),
      });

      await expect(
        invokeEdgeFunction('initiate-mpesa-payment', { invoiceId: 'inv-1' }),
      ).rejects.toThrow('mpesa gateway timeout');
      await expect(
        initiateMpesaPayment({ invoiceId: 'inv-1', phoneNumber: '254700000001' }),
      ).rejects.toThrow('mpesa gateway timeout');
      expect(invokeMock).toHaveBeenCalledTimes(2);
    });

    it('returns the function payload when the call succeeds', async () => {
      invokeMock.mockResolvedValue({
        data: { CheckoutRequestID: 'ws_CO_1' },
        error: null,
      });

      // Discriminating counterpart to the test above: the wrapper is not
      // rejecting unconditionally.
      await expect(
        initiateMpesaPayment({ invoiceId: 'inv-1', phoneNumber: '254700000001' }),
      ).resolves.toEqual({ CheckoutRequestID: 'ws_CO_1' });
    });

    it('forwards an idempotency key on money-moving calls and sends no header without one', async () => {
      invokeMock.mockResolvedValue({ data: { success: true }, error: null });

      const mpesa = { invoiceId: 'inv-1', phoneNumber: '254700000001' };
      await initiateMpesaPayment(mpesa, 'idem-mpesa-1');
      expect(invokeMock).toHaveBeenLastCalledWith('initiate-mpesa-payment', {
        body: { invoice_id: 'inv-1', phone_number: '254700000001' },
        headers: { 'idempotency-key': 'idem-mpesa-1' },
      });

      const transfer = {
        subscriptionId: 'sub-1',
        amount: '25000.00',
        currency: 'KES',
        userBankName: 'Equity',
        userAccountName: 'Bright Path',
        userAccountNumber: '0123456789',
      };
      await processBankTransfer(transfer, 'idem-bank-1');
      expect(invokeMock).toHaveBeenLastCalledWith('process-bank-transfer', {
        body: transfer,
        headers: { 'idempotency-key': 'idem-bank-1' },
      });

      // Callers that pass no key must not inherit the previous call's header.
      await initiateMpesaPayment(mpesa);
      expect(invokeMock).toHaveBeenLastCalledWith('initiate-mpesa-payment', {
        body: { invoice_id: 'inv-1', phone_number: '254700000001' },
        headers: undefined,
      });
    });
  });
});
