import { expect, test } from '@playwright/test';
import { sessionFixture } from './portal-session-custody.fixture';

let fixture: Awaited<ReturnType<typeof sessionFixture>>;
test.beforeEach(async ({ page }) => {
  fixture = await sessionFixture();
  await page.goto(fixture.url);
  await page.waitForFunction(() => Boolean(window.sessionAttack));
  expect(await page.evaluate(() => window.sessionAttack.client.login('a@school.test', 'pw'))).toMatchObject({ ok: true });
});
test.afterEach(async () => { await fixture.close(); });

test('SEC-097 navigation mid-refresh keeps the successor cookie; true replay is refused', async ({ page, context }) => {
  await page.evaluate(() => { void window.sessionAttack.client.refresh(); });
  await expect.poll(fixture.refreshes).toBe(1);
  await page.goto(`${fixture.url}/navigated`);
  await page.waitForFunction(() => Boolean(window.sessionAttack));
  const boot = page.evaluate(() => window.sessionAttack.client.bootstrap());
  // Hold the response until the replacement document actually sees the old handle denied.
  await expect.poll(fixture.statusDenials).toBeGreaterThan(0);
  fixture.release();
  expect((await boot).kind).toBe('authenticated');
  expect(fixture.refreshes()).toBe(1); // status-only recovery, never retry provider rotation
  const cookies = await context.cookies();
  expect(cookies.find((cookie) => cookie.name === '__Host-bp_session')).toMatchObject({ value: 'handle-2', httpOnly: true });
  const replay = await context.request.post(`${fixture.url}/api/v1/auth/web-session/refresh`, {
    headers: { Cookie: '__Host-bp_session=handle-1', 'x-bp-csrf': 'c'.repeat(43) },
  });
  expect(replay.status()).toBe(401);
});

test('SEC-071 sign-out removes tenant residue from real browser storage', async ({ page }) => {
  await page.evaluate(() => window.sessionAttack.seed());
  await page.evaluate(async () => {
    await new Promise<void>((done, reject) => {
      const request = indexedDB.open('BrightPathDB');
      request.onupgradeneeded = () => request.result.createObjectStore('tenant-data');
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        const tx = db.transaction('tenant-data', 'readwrite');
        tx.objectStore('tenant-data').put('tenant-a ADM-001', 'student-a');
        tx.oncomplete = () => { db.close(); done(); };
      };
    });
    await (await caches.open('private-responses')).put('/learner', new Response('tenant-a ADM-001'));
  });
  expect(await page.evaluate(() => window.sessionAttack.dump())).toContain('ADM-001');
  expect(await page.evaluate(() => window.sessionAttack.client.logout())).toBe('revoked');
  const dump = await page.evaluate(() => window.sessionAttack.dump());
  expect(dump).not.toContain('tenant-a');
  expect(dump).not.toContain('student-a');
  expect(dump).not.toContain('ADM-001');
  expect(dump).not.toContain('principal-a');
  expect(dump).not.toContain('payment-a');
  expect(dump).not.toContain('session-a');
  expect(dump).not.toContain('item-a');
  expect(dump).toContain('brightpath-color-mode=dark');
  expect(dump).toContain('accessibility-preferences={"highContrast":true}');
  expect(await page.evaluate(async () => (await indexedDB.databases()).map((db) => db.name))).not.toContain('BrightPathDB');
  expect(await page.evaluate(() => caches.keys())).toEqual([]);
});

test('SEC-071 same-tab principal switch purges the previous onboarding draft before admission', async ({ page }) => {
  await page.evaluate(() => window.sessionAttack.seed());
  expect(await page.evaluate(() => window.sessionAttack.client.login('b@school.test', 'pw'))).toMatchObject({ ok: true });
  expect(await page.evaluate(() => window.sessionAttack.client.holderId())).toBe('20000000-0000-4000-8000-00000000000b');
  const dump = await page.evaluate(() => window.sessionAttack.dump());
  expect(dump).not.toContain('principal-a');
  expect(dump).not.toContain('ADM-001');
  expect(dump).toContain('brightpath-color-mode=dark');
});
