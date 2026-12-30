import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { chromium } from '@playwright/test';
import { statusBodyOf } from '../src/lib/web-session/bff-preprincipal-wire.fixture.ts';
import { portalBff } from './portal-client-bff.ts';
import { requireBackendRefusalWithoutChange } from './role-boundary-evidence.ts';

const refused = { status: 403, json: { success: false, data: null, error: { code: 'ACADEMIC.CAPABILITY.NOT_GRANTED' } } };

test('backend role evidence accepts only a real refusal with unchanged authoritative read-back', async () => {
  await requireBackendRefusalWithoutChange(async () => ({ version: 1 }), async () => refused);
  await assert.rejects(() => requireBackendRefusalWithoutChange(
    async () => ({ version: 1 }), async () => ({ ...refused, status: 200 }),
  ), /HTTP 403/);
  let version = 0;
  await assert.rejects(() => requireBackendRefusalWithoutChange(
    async () => ({ version: version++ }), async () => refused,
  ), /must not change/);
  for (const code of ['AUTH.CSRF.DENIED', 'AUTH.MFA.REQUIRED', 'AUTH.ELEVATION.REQUIRED', 'RELEASE.OPERATION.DISABLED']) {
    await assert.rejects(() => requireBackendRefusalWithoutChange(
      async () => ({}), async () => ({ status: 403, json: { error: { code } } }),
    ), /not a role refusal/);
  }
  await requireBackendRefusalWithoutChange(
    async () => ({ recipient: 'teacher-1', operations: [] }),
    async () => ({ status: 403, json: { error: { code: 'AUTH.ELEVATION.REQUIRED' } } }),
    'AUTH.ELEVATION.REQUIRED',
  );
});

test('all five role journeys wire their named operation to backend and state assertions', () => {
  const locations = [
    { file: 'list-a-attendance.spec.ts', policy: 2, grade: 0, platform: 0, markers: 2,
      roles: ['teacher', 'platform operator'], assertion: 'expectPolicyBackendDenied(page, adminPage)' },
    { file: 'list-a-learners.spec.ts', policy: 0, grade: 0, platform: 1, markers: 1,
      roles: ['school administrator'], assertion: 'expectPlatformGrantBackendDenied(page, teacherPage,' },
    { file: 'list-a-role-boundaries.spec.ts', policy: 0, grade: 2, platform: 0, markers: 2,
      roles: ['finance preparer', 'finance approver'], assertion: 'expectGradeBackendDenied(page, teacherPage, ASSESSMENT)' },
  ];
  const specs = readdirSync(new URL('./', import.meta.url)).filter((file) => /^list-a-.*\.spec\.ts$/.test(file));
  const sources = specs.map((file) => readFileSync(new URL(file, import.meta.url), 'utf8'));
  for (const location of locations) {
    const source = readFileSync(new URL(location.file, import.meta.url), 'utf8');
    assert.equal((source.match(/await expectPolicyBackendDenied\(page, adminPage\)/g) ?? []).length, location.policy);
    assert.equal((source.match(/await expectGradeBackendDenied\(page, teacherPage, ASSESSMENT\)/g) ?? []).length, location.grade);
    assert.equal((source.match(/await expectPlatformGrantBackendDenied\(page, teacherPage,/g) ?? []).length, location.platform);
    assert.equal((source.match(/staging NOT_PROVEN/g) ?? []).length, location.markers);
    for (const role of location.roles) {
      const declaration = `declareListAJourney('role boundary ${role}',`;
      assert.equal(sources.reduce((count, text) => count + text.split(declaration).length - 1, 0), 1, role);
      const start = source.indexOf(declaration);
      assert.ok(start >= 0, `${role} lives in ${location.file}`);
      const next = source.indexOf('declareListAJourney(', start + declaration.length);
      const journey = source.slice(start, next < 0 ? undefined : next);
      assert.ok(journey.includes(`await ${location.assertion}`), `${role} keeps its backend refusal`);
      assert.match(journey, /test\('[^'\n]*staging NOT_PROVEN[^'\n]*'/);
      const title = /test\('([^'\n]*)'/.exec(journey)?.[1];
      assert.ok(title, `${role} has a test title`);
      assert.equal(sources.reduce((count, text) => count + text.split(`test('${title}'`).length - 1, 0), 1, title);
    }
  }
});

test('actual portal client runs in Chromium with HttpOnly cookie and CSRF (local fixture server, NOT staging)', async () => {
  const calls: { method: string | undefined; cookie: string | undefined; csrf: string | string[] | undefined; intent: string | string[] | undefined; authorization: string | undefined }[] = [];
  const server = createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');
    if (req.url === '/') {
      res.setHeader('Content-Type', 'text/html');
      res.setHeader('Set-Cookie', 'bp-unit-session=session-1; HttpOnly; SameSite=Strict; Path=/');
      res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'");
      res.end('<!doctype html><title>Local portal transport fixture</title>');
    } else if (req.url === '/api/v1/auth/web-session/status') {
      res.end(JSON.stringify({ success: true, data: statusBodyOf({
          userId: '00000000-0000-4000-8000-000000000001',
          tenantId: '00000000-0000-4000-8000-000000000002', role: 'teacher', mustChangePassword: false,
          assurance: 'aal2', mfaRequired: false,
        }, 'c'.repeat(43)) }));
    } else if (req.url === '/api/v1/attendance/policies') {
      calls.push({ method: req.method, cookie: req.headers.cookie, csrf: req.headers['x-bp-csrf'],
        intent: req.headers['idempotency-key'], authorization: req.headers.authorization });
      res.statusCode = 403;
      res.end(JSON.stringify(refused.json));
    } else {
      res.statusCode = 404;
      res.end('{}');
    }
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
  try {
    browser = await chromium.launch({ headless: true });
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    const page = await browser.newPage();
    await page.goto(`http://127.0.0.1:${address.port}`);
    const answer = await portalBff(page, {
      method: 'POST', path: '/attendance/policies', body: { intent_id: 'idem-boundary-1' },
    });
    assert.equal(answer.status, 403);
    assert.deepEqual(answer.json, refused.json);
    assert.deepEqual(calls, [{ method: 'POST', cookie: 'bp-unit-session=session-1', csrf: 'c'.repeat(43),
      intent: 'idem-boundary-1', authorization: undefined }]);
    assert.equal(await page.evaluate(() => document.cookie), '');
    // Real exception-filter envelopes MUST survive the client's error path.
    // In particular success:false/data:null may not become a null body.
    for (const { status, code } of [
      { status: 403, code: 'AUTH.ELEVATION.REQUIRED' },
      { status: 429, code: 'TOO_MANY_REQUESTS' },
      { status: 401, code: 'AUTH.SESSION.REQUIRED' },
    ]) {
      assert.equal(typeof status, 'number');
      const json = { success: false, data: null, error: { code } };
      await page.route('**/api/v1/boundary-envelope-fixture', (route) => route.fulfill({
        status, contentType: 'application/json', body: JSON.stringify(json),
      }));
      // The refresh on a 401 is itself refused; no different session is minted.
      await page.route('**/api/v1/auth/web-session/refresh', (route) => route.fulfill({
        status: 401, contentType: 'application/json', body: JSON.stringify(json),
      }));
      const answer = await portalBff(page, { method: 'GET', path: '/boundary-envelope-fixture' });
      assert.equal(answer.status, status);
      assert.deepEqual(answer.json, json);
    }
  } finally {
    await browser?.close();
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
