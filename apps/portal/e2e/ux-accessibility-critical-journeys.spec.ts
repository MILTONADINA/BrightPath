import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import type { Page } from '@playwright/test';
import { authRequirements, expect, test } from './auth.fixture';
import {
  journeyVerdict,
  surfaceSummaries,
  UX_DEFECT_CLASSES,
  type UxAuditFinding,
  type UxDefectClass,
  type UxSurfaceReport,
} from '../src/lib/ux/ux-a11y-audit';
import { UX_APPROVED_WIDTHS } from '../src/lib/ux/ux-layout';
import { UX_AUDIT_MODULE_PATH, UX_HARNESS_NOT_SERVED, uxAuditModuleServed, uxHarnessServed } from './ux-harness-served';

/**
 * Feature 40 FR-001 / FR-002 / US-40.1 (SC-002, SC-003).
 *
 * The anchor proves the detectors on the harness: a clean critical journey
 * passes axe (WCAG 2.2 AA tags) and every static/driven check, and each
 * seeded defect class (focus lost, chart-only, gesture-only, undersized
 * target, hover-only) is caught and blocks the journey. Real portal routes are
 * scanned in report-only mode (rollout step 1) unless UX_A11Y_GATE=blocking.
 * Web results only: native results come from Flutter integration_test and
 * are reported separately (FR-002); a web PASS never stands in for them.
 * The manual NVDA/TalkBack script (O-41-1) is a Definition of Done item this
 * suite cannot replace.
 */

const HARNESS = '/src/tests/ux/harness/ux-harness.html';
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const requireFromHere = createRequire(import.meta.url);

function axeSourcePath(): string {
  // axe-core is a dependency of the portal's @axe-core/react (dev-only use here).
  const reactAxe = requireFromHere.resolve('@axe-core/react');
  return createRequire(reactAxe).resolve('axe-core');
}

type AxeViolation = { id: string; impact: string | null; help: string; nodes: { target: string[] }[] };
type AuditWindow = Window & {
  __uxHarnessReady?: string;
  __uxAudit?: typeof import('../src/lib/ux/ux-a11y-audit');
  axe?: { run: (ctx: Document, opts: unknown) => Promise<{ violations: AxeViolation[] }> };
};

async function runAxe(page: Page): Promise<AxeViolation[]> {
  // The page keeps its real CSP (script-src 'self'): an injected <script> is blocked, so the engine is
  // evaluated through the protocol instead, which is how @axe-core/playwright loads it too.
  await page.evaluate(readFileSync(axeSourcePath(), 'utf8'));
  return page.evaluate(async (tags) => {
    const w = window as AuditWindow;
    const result = await w.axe!.run(document, { runOnly: { type: 'tag', values: tags }, resultTypes: ['violations'] });
    return result.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.map((n) => ({ target: n.target.map(String) })) }));
  }, AXE_TAGS);
}

async function openScenario(page: Page, scenario: string) {
  await page.route('**/api/v1/__ux-harness/effects/preview', (route) =>
    route.fulfill({
      json: {
        success: true,
        data: {
          subject_id: 'learner-2',
          subject_label: 'Amina',
          amount_minor: '150000',
          currency: 'KES',
          effect_kind: 'FEE_PAYMENT_RECORD',
          effect_label: 'Record payment',
          resource_version: 'v7',
          effect_digest: 'a'.repeat(64),
          destructive_literal: null,
        },
      },
    }),
  );
  await page.goto(`${HARNESS}?scenario=${scenario}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction((s) => (window as AuditWindow).__uxHarnessReady === s, scenario);
}

async function staticAudit(page: Page, journeyId: string): Promise<UxSurfaceReport> {
  return page.evaluate((id) => (window as AuditWindow).__uxAudit!.auditDom(document, id), journeyId);
}

async function axeReport(page: Page, journeyId: string): Promise<UxSurfaceReport> {
  const violations = await runAxe(page);
  const findings = await page.evaluate((v) => (window as AuditWindow).__uxAudit!.axeFindings(v), violations);
  return { surface: 'web', journeyId, findings };
}

/** Keyboard only: open the dialog from its trigger, close with Escape, check where focus went. */
async function focusReturn(page: Page): Promise<UxAuditFinding | null> {
  const trigger = page.getByTestId('ux-trigger');
  await trigger.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  return page.evaluate(() => {
    const w = window as AuditWindow;
    return w.__uxAudit!.focusReturnFinding(document.querySelector('[data-testid="ux-trigger"]'), document.activeElement);
  });
}

/** Driven hover check: hovering a row must not reveal actions a sighted keyboard user cannot see. */
async function hoverRevealFindings(page: Page): Promise<UxAuditFinding[]> {
  const out: UxAuditFinding[] = [];
  const rows = page.locator('tr, li, [data-row-id]');
  const n = await rows.count();
  for (let i = 0; i < n; i += 1) {
    const row = rows.nth(i);
    const count = () => row.evaluate((el) => (window as AuditWindow).__uxAudit!.countVisibleInteractive(el));
    await page.mouse.move(0, 0);
    const before = await count();
    await row.hover();
    const after = await count();
    if (after > before) {
      out.push({ defect: 'HOVER_ONLY', severity: 'critical', selector: `row ${i}`, detail: `${after - before} action(s) appear only on hover` });
    }
  }
  return out;
}

const SEEDED: Record<UxDefectClass, string> = {
  FOCUS_LOST: 'defect-focus-lost',
  CHART_ONLY: 'defect-chart-only',
  GESTURE_ONLY: 'defect-gesture-only',
  UNDERSIZED_TARGET: 'defect-undersized-target',
  HOVER_ONLY: 'defect-hover-only',
};

test.describe('BPA-UX-ACCESSIBILITY D3', () => {
  // skip-ledger: audit-S1
  test.skip(process.env.E2E_SERVE_BUILD === 'true', 'NOT VERIFIED here: the UX harness is served only by the Vite dev server.');
  // A built staging portal answers the harness and audit module paths with the SPA index, so the harness never
  // sets __uxHarnessReady and the wait runs into the timeout. Probe the served artifact and skip with a reason.
  test.beforeEach(async ({ request }, testInfo) => {
    const served = (await uxHarnessServed(request)) && (await uxAuditModuleServed(request));
    testInfo.skip(!served, UX_HARNESS_NOT_SERVED);
  });
  test('BP-UX-ACCESSIBILITY-AC-001: automated and manual checks catch focus, chart-only, gesture-only and target-size defects', async ({ page }) => {
    // Nine axe scans (3 widths x 3 variants), a per-row hover sweep and five seeded scenarios do not fit the
    // 30 s default: the staging run timed out here with the harness already loaded.
    test.setTimeout(240_000);
    const reports: UxSurfaceReport[] = [];

    // 1. The clean critical journey passes at every approved width, at 200
    //    percent text and in RTL, by axe, static checks, hover and keyboard.
    for (const width of UX_APPROVED_WIDTHS) {
      for (const variant of ['default', 'text-200', 'rtl'] as const) {
        await page.setViewportSize({ width, height: 900 });
        await openScenario(page, 'clean');
        if (variant === 'text-200') await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
        if (variant === 'rtl') await page.evaluate(() => document.documentElement.setAttribute('dir', 'rtl'));
        const id = `clean@${width}/${variant}`;
        const report: UxSurfaceReport = {
          surface: 'web',
          journeyId: id,
          findings: [
            ...(await axeReport(page, id)).findings,
            ...(await staticAudit(page, id)).findings,
            ...(await hoverRevealFindings(page)),
          ],
        };
        const focus = await focusReturn(page);
        if (focus) report.findings.push(focus);
        reports.push(report);
        expect(journeyVerdict(report).blocking, `${id} must have zero critical and serious defects`).toEqual([]);
      }
    }

    // 2. Each seeded defect class is caught and blocks the journey (SC-003).
    for (const defect of UX_DEFECT_CLASSES) {
      await page.setViewportSize({ width: 360, height: 900 });
      await openScenario(page, SEEDED[defect]);
      const report = await staticAudit(page, SEEDED[defect]);
      if (defect === 'FOCUS_LOST') {
        const f = await focusReturn(page);
        if (f) report.findings.push(f);
      }
      if (defect === 'HOVER_ONLY') report.findings.push(...(await hoverRevealFindings(page)));
      const caught = report.findings.filter((f) => f.defect === defect);
      expect(caught.length, `seeded ${defect} must be detected`).toBeGreaterThan(0);
      const verdict = journeyVerdict(report);
      expect(verdict.status, `a ${defect} defect must block the journey`).toBe('BLOCKED');
      expect(verdict.blocking.some((f) => f.defect === defect)).toBe(true);
      reports.push(report);
    }

    // 3. Web and native are reported separately: this suite never yields a native verdict.
    const summary = surfaceSummaries(reports);
    expect(summary.web).toBe('BLOCKED'); // the seeded runs are blocked, as required
    expect(summary.native).toBe('NOT_RUN');
    expect(reports.every((r) => r.surface === 'web')).toBe(true);
    test.info().annotations.push({ type: 'ux-surface-summary', description: JSON.stringify(summary) });
  });
});

test.describe('BPA-UX-ACCESSIBILITY D3 real portal routes', () => {
  const blocking = process.env.UX_A11Y_GATE === 'blocking';

  async function scan(page: Page, path: string) {
    for (const width of UX_APPROVED_WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path, { waitUntil: 'domcontentloaded' });
      await page.waitForLoadState('networkidle').catch(() => undefined);
      const violations = await runAxe(page);
      // Same-origin dynamic import: allowed by script-src 'self', unlike an inline module script.
      const findings = await page.evaluate(
        async ({ v, id, module }) => {
          const a: typeof import('../src/lib/ux/ux-a11y-audit') = await import(/* @vite-ignore */ module);
          return [...a.axeFindings(v), ...a.auditDom(document, id).findings];
        },
        { v: violations, id: `${path}@${width}`, module: UX_AUDIT_MODULE_PATH },
      );
      const verdict = journeyVerdict({ surface: 'web', journeyId: `${path}@${width}`, findings });
      test.info().annotations.push({
        type: blocking ? 'ux-a11y-blocking' : 'ux-a11y-report-only',
        description: JSON.stringify({ journey: verdict.journeyId, status: verdict.status, blocking: verdict.blocking.slice(0, 20) }),
      });
      // The verdict must be internally consistent in either mode.
      expect(verdict.status === 'BLOCKED').toBe(verdict.blocking.length > 0);
      if (blocking) expect(verdict.blocking, `${verdict.journeyId} has critical or serious defects`).toEqual([]);
    }
  }

  // skip-ledger: audit-S1
  test.skip(process.env.E2E_SERVE_BUILD === 'true', 'NOT VERIFIED here: the audit module is loaded from the Vite dev server.');
  test('public sign-in journey is scanned at 360, 768 and 1280 px', async ({ page }) => {
    await scan(page, '/auth');
  });

  test.describe('teacher principal', () => {
    // skip-ledger: audit-S1
    test.skip(!authRequirements.teacher.available, authRequirements.teacher.notVerified);
    test('teacher attendance journey is scanned at 360, 768 and 1280 px', async ({ teacherPage }) => {
      await scan(teacherPage, '/teacher/attendance');
      await scan(teacherPage, '/attendance/tracker');
    });
  });
});
