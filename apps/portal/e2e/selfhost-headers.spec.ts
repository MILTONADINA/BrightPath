import { test, expect } from '@playwright/test';
import { startHeaderFixture } from './selfhost-header-fixture.mjs';

for (const host of ['deploy/selfhost/Caddyfile', 'deploy/selfhost/staging/Caddyfile.staging']) {
  test.describe(host, () => {
    let fixture: Awaited<ReturnType<typeof startHeaderFixture>>;
    test.beforeAll(async () => {
      fixture = await startHeaderFixture(host);
    });
    test.afterAll(async () => {
      await fixture.close();
    });

    test('T01 observed step-5 response retains both policies', async ({ request }, testInfo) => {
      const response = await request.get(`${fixture.url}/auth?policy=step5`);
      const headers = response.headers();
      await testInfo.attach('observed-step5-headers.json', {
        body: JSON.stringify(
          { fixture: 'loopback-only, not deployed', host, status: response.status(), headers },
          null,
          2
        ),
        contentType: 'application/json',
      });
      expect(headers['content-security-policy']).toContain("script-src 'self';");
      expect(headers['content-security-policy-report-only']).toContain("style-src 'self' 'sha256-");
      expect(headers['cross-origin-embedder-policy']).toBe('credentialless');
    });

    test('T01 enforced-target loading shell remains styled before JavaScript', async ({
      page,
    }, testInfo) => {
      await page.route('**/assets/**/*.js', (route) => route.abort());
      const response = await page.goto(`${fixture.url}/auth`);
      await testInfo.attach('observed-target-headers.json', {
        body: JSON.stringify(response?.headers(), null, 2),
        contentType: 'application/json',
      });
      await expect(page.getByRole('status')).toContainText('Loading your school');
      await expect(page.locator('.bp-shell')).toHaveCSS('position', 'fixed');
      await expect(page.locator('.bp-shell-bar')).toHaveCSS('width', '140px');
      await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
      await expect(page.locator('.bp-shell')).toHaveCSS('color', 'rgb(245, 245, 245)');
      expect(
        await page
          .locator('.bp-shell-bar')
          .evaluate((bar) => getComputedStyle(bar, '::after').animationName)
      ).toBe('none');
    });

    test('T01 login and hash-compatible Emotion CSSOM styles survive target enforcement', async ({
      page,
    }) => {
      await page.goto(`${fixture.url}/auth`);
      await expect(page.getByRole('button', { name: /sign in/i }).first()).toBeVisible();
      await expect(page.locator('.MuiPaper-root').first()).toHaveCSS('border-radius', '12px');
      const sheets = await page.locator('style[data-emotion]').evaluateAll((elements) =>
        elements.map((element) => ({
          text: element.textContent,
          rules: element instanceof HTMLStyleElement ? (element.sheet?.cssRules.length ?? 0) : 0,
        }))
      );
      expect(sheets.length).toBeGreaterThan(0);
      expect(sheets.every((sheet) => sheet.text === '')).toBe(true);
      expect(sheets.some((sheet) => sheet.rules > 0)).toBe(true);
    });

    test('T01 real LTR/RTL caches preserve mirrored styles and deny injected nonempty style', async ({
      page,
    }) => {
      await page.goto(`${fixture.url}/__style-fixture/`);
      const mirrored = page.getByTestId('mirrored');
      await expect(mirrored).toHaveCSS('margin-left', '24px');
      await expect(mirrored).toHaveCSS('padding', '16px');
      await page.getByRole('button', { name: 'Exercise RTL cache' }).click();
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
      await expect(mirrored).toHaveCSS('margin-right', '24px');
      await expect(mirrored).toHaveCSS('margin-left', '0px');
      const denied = page.evaluate(
        () =>
          new Promise<string>((resolve) => {
            document.addEventListener('securitypolicyviolation', (event) => {
              if (event.blockedURI === 'inline' && event.disposition === 'enforce')
                resolve(event.effectiveDirective);
            });
            const style = document.createElement('style');
            style.textContent = '[data-testid="mirrored"] { color: rgb(255, 0, 0) !important; }';
            document.head.append(style);
          })
      );
      expect(await denied).toBe('style-src-elem');
      await expect(mirrored).toHaveCSS('color', 'rgb(12, 34, 56)');
    });

    test('T02 adverse font network still renders readable login without Google requests', async ({
      page,
    }) => {
      const attempted: string[] = [];
      page.on('request', (request) => {
        if (/fonts\.(googleapis|gstatic)\.com/.test(request.url())) attempted.push(request.url());
      });
      await page.route('**/*', async (route) => {
        if (new URL(route.request().url()).origin !== fixture.url)
          await route.abort('internetdisconnected');
        else await route.continue();
      });
      // Use the actual step-5 policy: the target's denial must not hide a dependency.
      await page.goto(`${fixture.url}/auth?policy=step5`);
      await expect(page.getByRole('button', { name: /sign in/i }).first()).toBeVisible();
      await expect(page.locator('body')).toHaveCSS('font-size', '16px');
      expect(
        await page.locator('body').evaluate((body) => getComputedStyle(body).fontFamily)
      ).toMatch(/sans-serif/);
      expect(attempted).toEqual([]);
    });

    test('T02 noscript shell is readable with fonts unavailable', async ({ browser }) => {
      const context = await browser.newContext({ javaScriptEnabled: false });
      try {
        const page = await context.newPage();
        const attempted: string[] = [];
        page.on('request', (request) => {
          if (/fonts\.(googleapis|gstatic)\.com/.test(request.url())) attempted.push(request.url());
        });
        await page.route('**/*', (route) =>
          new URL(route.request().url()).origin === fixture.url
            ? route.continue()
            : route.abort('internetdisconnected')
        );
        await page.goto(`${fixture.url}/auth?policy=step5`);
        await expect(page.locator('.bp-shell-mark')).toBeVisible();
        await expect(page.locator('.bp-shell')).toHaveCSS('position', 'fixed');
        expect(attempted).toEqual([]);
      } finally {
        await context.close();
      }
    });
  });
}
