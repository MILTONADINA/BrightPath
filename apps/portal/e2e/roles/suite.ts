import { test, expect, request as pwRequest, type APIRequestContext, type Page } from '@playwright/test';
import type { TenantKey, TestRole } from '../seed/accounts';
import { BUGS, toleranceFor, type Observed } from './bugs';
import {
  ENDPOINTS, ISOLATION_TARGETS, ISOLATION_WRITES, LIST_LEAK_ENDPOINTS, foreignResources, leakMarkers, ownMarkers,
} from './matrix';
import {
  ISOLATION_PATCH_BODY, ISOLATION_READ_ROLES, ISOLATION_WRITE_ROLES, TAMPER_MARKER, endpointExpectation, isRefusalStatus, isolationExpectation, permittedMeaning, recordText,
} from './policy';
import { acct, call, getData, getLocal, loginViaPortal, logoutAndAssertCleared, tokenFor } from './support';
import { assertRouteRenders, observeRoute, trackConsoleErrors, type RouteSpec, type RouteTracker } from './route-observe';
import { sql } from '../seed/seed-io';
import { readTamperColumnSql, restoreTamperColumnSql, withUndo } from './restore';
import { overdueFromRow, ownOverdueSql, parseOverdue } from './overdue';
import { collectPages } from './pages';

export type RoleConfig = {
  role: TestRole;
  /** UI routes the role must reach and see data on. */
  allowed: RouteSpec[];
  /** UI routes that belong to other roles; the portal must send this role to one of its own routes. */
  uiRefused: string[];
  /** Extra backend calls: `oneOf` are the acceptable statuses. */
  extraApi?: { id: string; method: 'POST' | 'GET'; path: () => string; body?: () => unknown; oneOf: number[] }[];
};

/** Headline of each protected page; its absence proves the refused role saw none of it. */
const PROTECTED_HEADINGS: Record<string, RegExp> = {
  '/admin/dashboard': /Admin Dashboard/,
  '/owner/console': /Organization Owner Console/,
  '/parent/home': /Parent Dashboard/,
  '/finance/dashboard': /Finance Dashboard/,
  '/principal/dashboard': /Principal Dashboard/,
  '/teacher/home': /Teacher Dashboard/,
};

const TENANTS: TenantKey[] = ['A', 'B'];

/**
 * Pin a known product bug (CTO ruling R1) from inside the test, after the
 * outcome is observed: the pin applies only when the observation IS the
 * documented symptom, so any other failure (500, 401, timeout, other leak)
 * stays red instead of counting as "expected fail".
 */
export const pinBug = (key: string, observed: Observed, marker?: string): void => {
  const bug = BUGS[key];
  // BUG-01..BUG-07 (bugs.ts): the id and title travel in the test.fail() description, which shows in the report.
  if (bug) test.fail(bug.symptom(observed, marker), `${bug.id}: ${bug.title}`);
};

const parsedData = (text: string): unknown => {
  try {
    return (JSON.parse(text) as { data?: unknown }).data ?? null;
  } catch {
    return text; // a non-JSON body is not a clean refusal
  }
};

/**
 * One describe block per role. Tests are tagged [allowed] [refused]
 * [isolation] [session] so the coverage table can be computed from the
 * reporter output. Logout is last because it destroys the shared session.
 * Tenant A and tenant B accounts of the role both act as callers.
 */
export function defineRoleSuite(cfg: RoleConfig): void {
  const role = cfg.role;
  test.describe(`role ${role}`, () => {
    let api: APIRequestContext;
    let tokens: Record<TenantKey, string>;
    let page: Page;
    let tracker: RouteTracker;

    test.beforeAll(async ({ browser }) => {
      test.setTimeout(180_000);
      api = await pwRequest.newContext();
      tokens = { A: await tokenFor(api, acct('A', role)), B: await tokenFor(api, acct('B', role)) };
      page = await browser.newPage();
      tracker = trackConsoleErrors(page);
      await loginViaPortal(page, acct('A', role));
    });
    test.afterAll(async () => {
      await page?.close();
      await api?.dispose();
    });

    for (const route of cfg.allowed) {
      test(`[allowed] ${route.path} renders data without errors`, async () => {
        const observed = await observeRoute(page, tracker, route);
        const key = `${role}:ui:${route.path}`;
        // 1. Everything the pinned bug does NOT explain is asserted BEFORE the pin is
        //    applied, so an unrelated failure on the route stays a real failure.
        await assertRouteRenders(page, observed, route, toleranceFor(BUGS[key], observed));
        // 2. The pin covers only the full assertion, which fails exactly because of the bug.
        pinBug(key, observed);
        await assertRouteRenders(page, observed, route);
      });
    }

    for (const ep of ENDPOINTS) {
      const want = endpointExpectation(ep, role);
      const permitted = want.reason === 'permitted';
      const title = permitted
        ? `[allowed] API ${ep.method} ${ep.id} ${permittedMeaning(ep)}`
        : `[refused] API ${ep.method} ${ep.id} is refused by the backend (403, ${want.reason})`;
      test(title, async () => {
        // a real write of the matrix is put back, whatever the answer was
        const res = await withUndo(ep.restore?.(), () => call(api, tokens.A, ep.method, ep.path(), ep.body));
        pinBug(`${role}:api:${ep.id}`, res);
        expect(res.status, res.text.slice(0, 200)).toBe(want.status);
      });
    }

    for (const extra of cfg.extraApi ?? []) {
      test(`[allowed] API ${extra.method} ${extra.id} succeeds (${extra.oneOf.join('/')})`, async () => {
        const res = await call(api, tokens.A, extra.method, extra.path(), extra.body?.());
        pinBug(`${role}:api:${extra.id}`, res);
        expect(extra.oneOf, res.text.slice(0, 200)).toContain(res.status);
      });
    }

    const homes = [...cfg.allowed.map((r) => r.path), '/'];
    for (const path of cfg.uiRefused) {
      test(`[refused] UI ${path} sends ${role} to one of its own routes`, async () => {
        await page.goto(path, { waitUntil: 'domcontentloaded' });
        // The RBAC redirect fires after capability loading, so poll for it. The
        // destination must be a route this role owns (or the landing page), not
        // an error page and not another role's data.
        await expect
          .poll(() => homes.includes(new URL(page.url()).pathname.replace(/(.)\/$/, '$1')), {
            timeout: 40_000,
            message: `${role} on ${path} ended at ${page.url()}; expected one of ${homes.join(', ')}`,
          })
          .toBe(true);
        await expect(page.getByText('Something went wrong')).toHaveCount(0);
        const heading = PROTECTED_HEADINGS[path];
        if (heading) await expect(page.locator('body')).not.toContainText(heading);
      });
    }

    for (const callerTenant of TENANTS) {
      const who = callerTenant === 'A' ? '' : 'tenant B caller: ';
      for (const target of ISOLATION_TARGETS) {
        // Only roles that pass the handler's role gate: otherwise the 403 comes
        // from the role gate and the tenant/school predicate is never exercised.
        if (!ISOLATION_READ_ROLES[target.kind].includes(role)) continue;
        for (const foreign of foreignResources(target.kind, callerTenant)) {
          const want = isolationExpectation(role, callerTenant, foreign.tenant);
          const title = want === 'allow'
            ? `[isolation] ${who}${target.kind} of ${foreign.label} is readable (tenant-wide role, own tenant)`
            : `[isolation] ${who}${target.kind} of ${foreign.label} is refused (403/404, no data)`;
          test(title, async () => {
            const res = await call(api, tokens[callerTenant], 'GET', target.path(foreign.id));
            pinBug(`${role}:iso:${target.kind}:${foreign.pinLabel}`, res, foreign.marker);
            if (want === 'allow') {
              expect(res.status, res.text.slice(0, 160)).toBe(200);
              expect(res.text).toContain(foreign.marker);
              return;
            }
            expect(isRefusalStatus(res.status), `${res.status} ${res.text.slice(0, 160)}`).toBe(true);
            // Error envelopes echo the requested path (the id), so only `data` is inspected.
            const payload = JSON.stringify(parsedData(res.text));
            expect(payload, 'a refused call must carry no data').toBe('null');
            expect(payload).not.toContain(foreign.marker);
          });
        }
      }

      for (const target of ISOLATION_WRITES) {
        if (!ISOLATION_WRITE_ROLES[target.kind].includes(role)) continue;
        for (const foreign of foreignResources(target.kind, callerTenant)) {
          test(`[isolation] ${who}PATCH ${target.kind} of ${foreign.label} is refused (403/404) and changes nothing`, async () => {
            // Read-back as the foreign tenant's own tenant-wide seeder: the record must be byte-identical.
            const owner = await tokenFor(api, acct(foreign.tenant, 'seeder'));
            const before = await call(api, owner, 'GET', target.path(foreign.id));
            expect(before.status, 'the seeder must be able to read the target').toBe(200);
            expect(before.text, 'the probe field must not already hold the marker').not.toContain(TAMPER_MARKER);
            // A vulnerable backend would leave the marker behind. The undo runs after the
            // read-back below (so the assertions still see the damage), pass or fail.
            const local = getLocal();
            const tenantId = getData().tenants[foreign.tenant].id;
            const column = sql(local, readTamperColumnSql(target.kind, foreign.id, tenantId))[0];
            const undo = () => { sql(local, restoreTamperColumnSql(target.kind, foreign.id, tenantId, TAMPER_MARKER, column)); };
            await withUndo(undo, async () => {
              const res = await call(api, tokens[callerTenant], 'PATCH', target.path(foreign.id), ISOLATION_PATCH_BODY[target.kind]);
              expect(isRefusalStatus(res.status), `${res.status} ${res.text.slice(0, 160)}`).toBe(true);
              const after = await call(api, owner, 'GET', target.path(foreign.id));
              expect(recordText(after.text), 'a refused write must not change the record').toBe(recordText(before.text));
              expect(after.text).not.toContain(TAMPER_MARKER);
            });
          });
        }
      }

      for (const listPath of LIST_LEAK_ENDPOINTS) {
        const ep = ENDPOINTS.find((e) => e.method === 'GET' && e.path() === listPath);
        if (!ep?.roles.includes(role)) continue;
        test(`[isolation] ${who}GET ${listPath} lists no foreign-school or foreign-tenant rows`, async () => {
          const res = await collectPages((after) => call(api, tokens[callerTenant], 'GET', `${listPath}?limit=100${after === undefined ? '' : `&after=${encodeURIComponent(after)}`}`));
          pinBug(`${role}:iso:list:${listPath}`, res);
          expect(res.status).toBe(200);
          // The caller's own school-1 records must be there, otherwise an empty list passes.
          const own = ownMarkers(callerTenant, listPath, role);
          for (const marker of own.all) expect(res.text, `${listPath} lacks the caller's own school-1 record ${marker}`).toContain(marker);
          if (own.any.length > 0) {
            expect(own.any.filter((m) => res.text.includes(m)), `${listPath} lacks the caller's own school-1 record`).not.toEqual([]);
          }
          for (const marker of leakMarkers(callerTenant)) expect(res.text).not.toContain(marker);
        });
      }
    }

    for (const callerTenant of TENANTS) {
      const overdue = ENDPOINTS.find((e) => e.id === 'overdue-fees');
      if (!overdue?.roles.includes(role)) continue;
      test(`[isolation] ${callerTenant === 'A' ? '' : 'tenant B caller: '}GET /finance/overdue-fees aggregates only the caller's own school`, async () => {
        const res = await call(api, tokens[callerTenant], 'GET', overdue.path());
        expect(res.status, res.text.slice(0, 200)).toBe(200);
        const got = parseOverdue(res.text);
        expect(got, `unexpected overdue-fees body ${res.text.slice(0, 200)}`).toBeDefined();
        const tenant = getData().tenants[callerTenant];
        const want = overdueFromRow(sql(getLocal(), ownOverdueSql(tenant.id, tenant.schools.s1.orgId))[0]);
        // The seed gives every school one past-due pending invoice, so an empty own school proves nothing.
        expect(want.count, 'the caller\'s own school must have an overdue invoice').toBeGreaterThan(0);
        expect(got, 'a tenant-wide or cross-tenant aggregate would be larger').toEqual(want);
      });
    }

    test('[session] logout clears the session and Back shows no protected data', async () => {
      await logoutAndAssertCleared(page, cfg.allowed[0].path, cfg.allowed[0].text);
    });
  });
}
