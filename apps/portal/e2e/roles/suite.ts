import { test, expect, request as pwRequest, type APIRequestContext, type Page } from '@playwright/test';
import type { TestRole } from '../seed/accounts';
import { BUGS } from './bugs';
import { ENDPOINTS, ISOLATION_TARGETS, LIST_LEAK_ENDPOINTS, foreignResources, leakMarkers } from './matrix';
import {
  acct, call, expectRouteRenders, loginViaPortal, logoutAndAssertCleared, tokenFor, trackConsoleErrors, type RouteSpec,
} from './support';

export type RoleConfig = {
  role: TestRole;
  /** UI routes the role must reach and see data on. */
  allowed: RouteSpec[];
  /** UI routes that belong to other roles; the portal must send this role away. */
  uiRefused: string[];
  /** Extra backend calls: `oneOf` are the acceptable statuses. */
  extraApi?: { id: string; method: 'POST' | 'GET'; path: () => string; body?: unknown; oneOf: number[] }[];
};

const markBug = (key: string) => {
  const bug = BUGS[key];
  if (bug) test.fail(true, `${bug.id}: ${bug.title}`);
};

/**
 * One describe block per role. Tests are tagged [allowed] [refused]
 * [isolation] [session] so the coverage table can be computed from the
 * reporter output. Logout is last because it destroys the shared session.
 */
export function defineRoleSuite(cfg: RoleConfig): void {
  const account = acct('A', cfg.role);
  test.describe(`role ${cfg.role}`, () => {
    let api: APIRequestContext;
    let token: string;
    let page: Page;
    let errors: string[];

    test.beforeAll(async ({ browser }) => {
      api = await pwRequest.newContext();
      token = await tokenFor(api, account);
      page = await browser.newPage();
      errors = trackConsoleErrors(page);
      await loginViaPortal(page, account);
    });
    test.afterAll(async () => {
      await page?.close();
      await api?.dispose();
    });

    for (const route of cfg.allowed) {
      test(`[allowed] ${route.path} renders data without errors`, async () => {
        markBug(`${cfg.role}:ui:${route.path}`);
        await expectRouteRenders(page, errors, route);
      });
    }

    for (const ep of ENDPOINTS) {
      const permitted = ep.roles.includes(cfg.role);
      if (permitted) {
        test(`[allowed] API ${ep.method} ${ep.id} returns ${ep.okStatus}`, async () => {
          markBug(`${cfg.role}:api:${ep.id}`);
          const res = await call(api, token, ep.method, ep.path(), ep.body);
          expect(res.status, res.text.slice(0, 200)).toBe(ep.okStatus);
        });
      } else {
        test(`[refused] API ${ep.method} ${ep.id} is refused by the backend (403)`, async () => {
          markBug(`${cfg.role}:api:${ep.id}`);
          const res = await call(api, token, ep.method, ep.path(), ep.body);
          expect(res.status, res.text.slice(0, 200)).toBe(403);
        });
      }
    }

    for (const extra of cfg.extraApi ?? []) {
      test(`[allowed] API ${extra.method} ${extra.id} succeeds (${extra.oneOf.join('/')})`, async () => {
        markBug(`${cfg.role}:api:${extra.id}`);
        const res = await call(api, token, extra.method, extra.path(), extra.body);
        expect(extra.oneOf, res.text.slice(0, 200)).toContain(res.status);
      });
    }

    for (const path of cfg.uiRefused) {
      test(`[refused] UI ${path} sends ${cfg.role} away`, async () => {
        markBug(`${cfg.role}:uirefused:${path}`);
        await page.goto(path, { waitUntil: 'domcontentloaded' });
        // The RBAC redirect fires after capability loading, so poll for it.
        await expect
          .poll(() => new URL(page.url()).pathname, { timeout: 40_000, message: `${cfg.role} stayed on ${path}` })
          .not.toBe(path);
      });
    }

    for (const target of ISOLATION_TARGETS) {
      for (const foreign of foreignResources(target.kind)) {
        test(`[isolation] ${target.kind} of ${foreign.label} is refused (403/404, no data)`, async () => {
          markBug(`${cfg.role}:iso:${target.kind}:${foreign.label}`);
          const res = await call(api, token, 'GET', target.path(foreign.id));
          expect([403, 404], `${res.status} ${res.text.slice(0, 160)}`).toContain(res.status);
          // Error envelopes echo the requested path (the id), so only `data` is inspected.
          const payload = JSON.stringify((JSON.parse(res.text) as { data?: unknown }).data ?? null);
          expect(payload, 'a refused call must carry no data').toBe('null');
          expect(payload).not.toContain(foreign.marker);
        });
      }
    }

    for (const listPath of LIST_LEAK_ENDPOINTS) {
      const ep = ENDPOINTS.find((e) => e.method === 'GET' && e.path() === listPath);
      if (!ep?.roles.includes(cfg.role)) continue;
      test(`[isolation] GET ${listPath} lists no foreign-school or foreign-tenant rows`, async () => {
        markBug(`${cfg.role}:iso:list:${listPath}`);
        const res = await call(api, token, 'GET', `${listPath}?limit=100`);
        expect(res.status).toBe(200);
        for (const marker of leakMarkers()) expect(res.text).not.toContain(marker);
      });
    }

    test('[session] logout clears the session and Back shows no protected data', async () => {
      markBug(`${cfg.role}:session:logout`);
      await logoutAndAssertCleared(page, cfg.allowed[0].path);
    });
  });
}
