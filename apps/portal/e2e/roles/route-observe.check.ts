import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { EXPECTED_HTTP, MAIN, httpFailure, isQuiet, localOrigins } from './route-observe.ts';
import { BUGS } from './bugs.ts';

const LOCAL = {
  apiUrl: 'http://127.0.0.1:54321', dbUrl: 'postgresql://127.0.0.1:54322/postgres', backendUrl: 'http://127.0.0.1:3000',
  portalUrl: 'http://localhost:8080', anonKey: 'a', serviceKey: 's', publishableKey: 'p',
};

describe('a failing call to ANY local origin is an error, not only the portal origin', () => {
  it('knows the portal, the backend and the local Supabase origin', () => {
    assert.deepEqual(localOrigins(LOCAL), ['http://localhost:8080', 'http://127.0.0.1:3000', 'http://127.0.0.1:54321']);
  });
  it('records a 500 of the portal proxy as a bare path (the BUG-06 pin matches this shape)', () => {
    assert.equal(httpFailure(LOCAL, 'GET', 'http://localhost:8080/api/v1/students?limit=5', 500), 'HTTP 500 GET /api/v1/students');
  });
  it('records a 500 of the backend and of the local Supabase API with their origin', () => {
    assert.equal(httpFailure(LOCAL, 'GET', 'http://127.0.0.1:3000/api/v1/classes', 500), 'HTTP 500 GET http://127.0.0.1:3000/api/v1/classes');
    assert.equal(httpFailure(LOCAL, 'GET', 'http://127.0.0.1:54321/rest/v1/profiles?select=*', 401), 'HTTP 401 GET http://127.0.0.1:54321/rest/v1/profiles');
  });
  it('ignores successes, redirects and origins the harness does not talk to', () => {
    assert.equal(httpFailure(LOCAL, 'GET', 'http://localhost:8080/x', 200), undefined);
    assert.equal(httpFailure(LOCAL, 'GET', 'http://localhost:8080/x', 304), undefined);
    assert.equal(httpFailure(LOCAL, 'GET', 'https://fonts.example.test/a.woff', 500), undefined);
  });
  it('lets through only the commented allowlist, by method, path and status', () => {
    assert.ok(EXPECTED_HTTP.length > 0 && EXPECTED_HTTP.every((e) => e.why.length > 10), 'every allowlist entry says why');
    assert.equal(httpFailure(LOCAL, 'GET', 'http://localhost:8080/favicon.ico', 404), undefined);
    assert.notEqual(httpFailure(LOCAL, 'GET', 'http://localhost:8080/favicon.ico', 500), undefined, 'same path, other status');
    assert.notEqual(httpFailure(LOCAL, 'POST', 'http://localhost:8080/favicon.ico', 404), undefined, 'same path, other method');
  });
  it('keeps BUG-06 recognisable on the new line shape, for the portal proxy and the backend itself', () => {
    const bug = BUGS['admin:ui:/admin/school-settings'];
    for (const line of ['HTTP 403 GET /api/v1/communication/settings', 'HTTP 403 GET http://127.0.0.1:3000/api/v1/communication/settings']) {
      assert.equal(bug.symptom({ text: '', errors: [line] }), true);
      assert.ok(bug.tolerance?.errors.some((re) => re.test(line)), line);
    }
  });
});

describe('a route is observed after it went quiet', () => {
  it('is quiet only with nothing in flight and a full quiet window since the last event', () => {
    assert.equal(isQuiet(0, 1_000, 2_500, 1_500), true);
    assert.equal(isQuiet(0, 1_000, 2_499, 1_500), false, 'a request ended 1499ms ago');
    assert.equal(isQuiet(1, 1_000, 99_000, 1_500), false, 'a request is still in flight');
  });
});

describe('route assertions look at the content region, not the whole page', () => {
  const src = readFileSync(new URL('./route-observe.ts', import.meta.url), 'utf8');
  const body = src.slice(src.indexOf('export async function assertRouteRenders'));
  it('scopes the heading, text and data assertions to the innermost <main>', () => {
    assert.equal(MAIN, 'main:not(:has(main))');
    assert.match(body, /page\.locator\(MAIN\)\.first\(\)\.getByRole\('heading'\)/);
    assert.match(body, /mainContentText\(page\)[^\n]*\.toMatch\(route\.text\)/);
    assert.match(body, /route\.data\) await expect\.poll\(\(\) => mainContentText\(page\)[^\n]*\.toMatch\(route\.data\)/);
    assert.doesNotMatch(body, /locator\('body'\)/, 'a whole-body match is satisfied by the sidebar');
    assert.doesNotMatch(body, /page\.getByRole\('heading'\)/, 'a page-wide heading is satisfied by the sidebar');
  });
  it('removes navigation (the breadcrumb included) from the region text', () => {
    const text = src.slice(src.indexOf('export async function mainContentText'), src.indexOf('/** Wait until'));
    assert.match(text, /querySelectorAll\('nav, \[role="navigation"\], \[aria-label="Breadcrumb"\]'\)/);
  });
  it('does not swallow a networkidle timeout silently and does not drop failed local resources', () => {
    assert.match(src, /networkidle[^\n]*\n?[^\n]*\.catch\(\(error: unknown\) => \{\s*console\.warn/);
    assert.match(src, /'Failed to load resource'|\^Failed to load resource\/\.test\(text\) && isLocal\(/);
    assert.doesNotMatch(src, /if \(\/\^Failed to load resource\/\.test\(text\)\) return;/);
    assert.doesNotMatch(src, /if \(url\.origin !== new URL\(getLocal\(\)\.portalUrl\)\.origin\) return;/);
  });
  it('every role spec names page-specific text for every allowed route', () => {
    for (const role of ['owner', 'admin', 'principal', 'finance', 'teacher', 'parent', 'student']) {
      const spec = readFileSync(new URL(`./${role}.spec.ts`, import.meta.url), 'utf8');
      const paths = spec.match(/path: '\/[^']+'/g) ?? [];
      const texts = spec.match(/text: /g) ?? [];
      assert.ok(paths.length >= 3, role);
      assert.ok(texts.length >= paths.length, `${role}: ${paths.length} paths but ${texts.length} text checks`);
    }
  });
});
