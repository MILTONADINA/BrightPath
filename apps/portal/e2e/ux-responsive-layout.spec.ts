import { expect, test, type Page } from '@playwright/test';
import type { UxAuditFinding } from '../src/lib/ux/ux-a11y-audit';
import {
  manifestJourneyEntryPoints,
  UX_APPROVED_WIDTHS,
  UX_PWA_JOURNEY_SUBSET_FIRST_PROFILE,
  UX_TEXT_SCALES,
} from '../src/lib/ux/ux-layout';

/**
 * Feature 40 FR-017 / FR-015 / US-40.1.
 *
 * At 360, 768 and 1280 px and at 100 and 200 percent text the register table
 * keeps every row and column reachable: the page never scrolls sideways, the
 * table scrolls inside a labelled, keyboard-focusable region with a sticky
 * identifier column, actions are always visible and at least 48 x 48 px, and
 * truncated long names keep their full accessible name. The PWA exposes no
 * journey subset in the first profile (O-27-2). Real routes are recorded in
 * report-only mode (rollout step 2) unless UX_A11Y_GATE=blocking.
 */

const HARNESS = '/src/tests/ux/harness/ux-harness.html';
const ROWS = 30;
const LONG_NAME = 'Nnamdi Chukwuemeka Oluwaseun Adebayo-Okonkwo Mohamed Abdirahman Tesfaye Gebremedhin Wanjiru Kamau Mutua';
type AuditWindow = Window & { __uxHarnessReady?: string; __uxAudit?: typeof import('../src/lib/ux/ux-a11y-audit') };

async function applyTextScale(page: Page, scale: number) {
  if (scale !== 1) await page.addStyleTag({ content: `html { font-size: ${scale * 100}% !important; }` });
}

async function pageOverflowPx(page: Page): Promise<number> {
  return page.evaluate(() => (document.scrollingElement?.scrollWidth ?? 0) - window.innerWidth);
}

test.describe('BPA-UX-ACCESSIBILITY D3', () => {
  // skip-ledger: audit-S1
  test.skip(process.env.E2E_SERVE_BUILD === 'true', 'NOT VERIFIED here: the UX harness is served only by the Vite dev server.');

  test('BP-UX-RESPONSIVE-LAYOUT-AC-001: data reachable at every approved width and text scale; no hover-only action or undersized target', async ({ page }) => {
    for (const width of UX_APPROVED_WIDTHS) {
      for (const scale of UX_TEXT_SCALES) {
        const label = `${width}px @ ${scale * 100}%`;
        await page.setViewportSize({ width, height: 800 });
        await page.goto(`${HARNESS}?scenario=responsive-table`, { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => (window as AuditWindow).__uxHarnessReady === 'responsive-table');
        await applyTextScale(page, scale);

        // No hidden horizontal loss at page level.
        expect(await pageOverflowPx(page), `${label}: the page must not scroll sideways`).toBeLessThanOrEqual(1);

        // Every row is present (no silent truncation).
        const region = page.getByRole('region', { name: /Grade 4 Blue register/ });
        await expect(region.locator('tbody tr')).toHaveCount(ROWS);

        // Long names: visually cut, full accessible name kept (rowheader and action names).
        await expect(region.getByRole('rowheader', { name: LONG_NAME })).toHaveCount(1);
        await expect(region.getByRole('button', { name: `Open: ${LONG_NAME}` })).toHaveCount(1);

        // Table overflow is reachable by keyboard and the identifier column stays visible.
        const geometry = await region.evaluate((el) => ({ scrollWidth: el.scrollWidth, clientWidth: el.clientWidth, tabIndex: el.tabIndex }));
        if (geometry.scrollWidth > geometry.clientWidth + 1) {
          expect(geometry.tabIndex, `${label}: a scrolling table must be focusable`).toBe(0);
          await region.focus();
          const before = await region.evaluate((el) => el.scrollLeft);
          for (let i = 0; i < 5; i += 1) await page.keyboard.press('ArrowRight');
          const after = await region.evaluate((el) => el.scrollLeft);
          expect(after, `${label}: arrow keys scroll the table`).toBeGreaterThan(before);
          await region.evaluate((el) => {
            el.scrollLeft = el.scrollWidth;
          });
          const reach = await region.evaluate((el) => {
            const box = el.getBoundingClientRect();
            const id = el.querySelector('tbody tr th[scope="row"]')!.getBoundingClientRect();
            const cells = el.querySelectorAll('tbody tr:first-child td');
            const last = cells[cells.length - 1].getBoundingClientRect();
            return { idLeft: id.left - box.left, idRight: box.right - id.right, lastRight: box.right - last.right };
          });
          expect(reach.idLeft, `${label}: identifier column is sticky`).toBeGreaterThanOrEqual(-1);
          expect(reach.idRight, `${label}: identifier column stays inside the region`).toBeGreaterThanOrEqual(-1);
          expect(reach.lastRight, `${label}: the last column is reachable`).toBeGreaterThanOrEqual(-1);
        }

        // No hover-only action, no undersized target.
        const findings = await page.evaluate(() => {
          const a = (window as AuditWindow).__uxAudit!;
          return [...a.findHoverOnlyActions(document), ...a.findUndersizedTargets(document)];
        });
        expect(findings as UxAuditFinding[], `${label}: hover-only or undersized controls`).toEqual([]);
        const firstRow = region.locator('tbody tr').first();
        const visible = () => firstRow.evaluate((el) => (window as AuditWindow).__uxAudit!.countVisibleInteractive(el));
        await page.mouse.move(0, 0);
        const beforeHover = await visible();
        await firstRow.hover();
        expect(await visible(), `${label}: hovering reveals no extra action`).toBe(beforeHover);
      }
    }

    // The PWA exposes no journey subset in the first profile.
    expect(UX_PWA_JOURNEY_SUBSET_FIRST_PROFILE).toEqual([]);
    const manifest = await page.request.get('/manifest.json');
    if (manifest.ok()) {
      expect(manifestJourneyEntryPoints((await manifest.json()) as Record<string, unknown>)).toEqual([]);
    }
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const sw = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return { controller: false, registrations: 0 };
      return {
        controller: navigator.serviceWorker.controller !== null,
        registrations: (await navigator.serviceWorker.getRegistrations()).length,
      };
    });
    expect(sw.controller, 'no service worker controls any journey').toBe(false);
    expect(sw.registrations).toBe(0);
  });
});

test.describe('BPA-UX-ACCESSIBILITY D3 real portal routes (responsive)', () => {
  const blocking = process.env.UX_A11Y_GATE === 'blocking';

  test('public sign-in page reflows at every approved width and text scale', async ({ page }) => {
    for (const width of UX_APPROVED_WIDTHS) {
      for (const scale of UX_TEXT_SCALES) {
        await page.setViewportSize({ width, height: 800 });
        await page.goto('/auth', { waitUntil: 'domcontentloaded' });
        await page.waitForLoadState('networkidle').catch(() => undefined);
        await applyTextScale(page, scale);
        const overflow = await pageOverflowPx(page);
        const zoomBlocked = await page.evaluate(() =>
          /user-scalable\s*=\s*no|maximum-scale\s*=\s*1(\.0)?\b/i.test(document.querySelector('meta[name="viewport"]')?.getAttribute('content') ?? ''),
        );
        test.info().annotations.push({
          type: blocking ? 'ux-responsive-blocking' : 'ux-responsive-report-only',
          description: JSON.stringify({ path: '/auth', width, scale, overflowPx: overflow, viewportBlocksZoom: zoomBlocked }),
        });
        if (blocking) {
          expect(overflow, `/auth ${width}px @ ${scale * 100}% scrolls sideways`).toBeLessThanOrEqual(1);
          expect(zoomBlocked, 'the viewport meta must not disable pinch zoom (WCAG 1.4.4)').toBe(false);
        } else {
          expect(Number.isFinite(overflow)).toBe(true);
        }
      }
    }
  });
});
