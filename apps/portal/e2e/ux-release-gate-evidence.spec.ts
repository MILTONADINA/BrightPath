import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import {
  releaseGateVerdict,
  UX_COMPLETION_FACETS,
  type UxEvidenceFacet,
  type UxEvidenceKind,
  type UxEvidenceRecord,
} from '../src/lib/ux/ux-evidence-gates';

/**
 * Feature 40 FR-005 / US-40.4 (SC-006): design approval and release
 * acceptance are separate evidence gates. A reviewed wireflow authorizes
 * implementation but never closes the claimed journey completion; missing
 * locale, state, accessibility, recovery or representative-task evidence
 * blocks it, and screenshots, mockups, component tests and developer runs are
 * never counted. "Evidence complete" is not an approval: release acceptance
 * remains an owner act (PROFILE-R1/R2).
 */

const HARNESS = '/src/tests/ux/harness/ux-harness.html';
const JOURNEY = 'attendance-register';
const digest = (n: number) => n.toString(16).padStart(64, '0');

function record(kind: UxEvidenceKind, facet: UxEvidenceFacet | undefined, n: number, result: 'PASS' | 'FAIL' = 'PASS'): UxEvidenceRecord {
  return { journeyId: JOURNEY, kind, facet, artifactDigest: digest(n), result, recordedAt: '2026-11-12T00:00:00Z' };
}

const WIREFLOW = record('WIREFLOW_REVIEW', undefined, 1);
const REAL: Record<UxEvidenceFacet, UxEvidenceRecord> = {
  LOCALE: record('REVIEWED_RECEIPT', 'LOCALE', 2),
  STATE: record('JOURNEY_RUN', 'STATE', 3),
  ACCESSIBILITY: record('MANUAL_SCRIPT', 'ACCESSIBILITY', 4),
  RECOVERY: record('JOURNEY_RUN', 'RECOVERY', 5),
  REPRESENTATIVE_TASK: record('USABILITY_SESSION', 'REPRESENTATIVE_TASK', 6),
};

async function renderGate(page: Page, records: UxEvidenceRecord[]) {
  await page.addInitScript((r) => {
    (window as Window & { __uxEvidence?: unknown }).__uxEvidence = r;
  }, records);
  await page.goto(`${HARNESS}?scenario=release-gate`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => (window as Window & { __uxHarnessReady?: string }).__uxHarnessReady === 'release-gate');
  return page.locator('[data-ux-gate="release"]');
}

test.describe('BPA-UX-ACCESSIBILITY D3', () => {
  // skip-ledger: audit-S1
  test.skip(process.env.E2E_SERVE_BUILD === 'true', 'NOT VERIFIED here: the UX harness is served only by the Vite dev server.');

  test('BP-UX-DESIGN-RELEASE-GATES-AC-001: reviewed wireflow cannot close release acceptance', async ({ browser }) => {
    const run = async (records: UxEvidenceRecord[]) => {
      const context = await browser.newContext();
      const page = await context.newPage();
      const gate = await renderGate(page, records);
      const text = (await gate.innerText()).replace(/\s+/g, ' ');
      await context.close();
      return { text, verdict: releaseGateVerdict(JOURNEY, records) };
    };

    // 1. A reviewed wireflow alone authorizes implementation and blocks completion.
    const wireflowOnly = await run([WIREFLOW]);
    expect(wireflowOnly.verdict.implementationAuthorized).toBe(true);
    expect(wireflowOnly.verdict.completion).toBe('BLOCKED');
    expect(wireflowOnly.verdict.missing).toEqual([...UX_COMPLETION_FACETS]);
    expect(wireflowOnly.text).toContain('Implementation authorized by reviewed wireflow');
    expect(wireflowOnly.text).toContain('Blocked');
    for (const f of ['Locale', 'State', 'Accessibility', 'Recovery', 'Representative task']) {
      expect(wireflowOnly.text).toContain(f);
    }

    // 2. Screenshots, mockups, component tests, developer and emulated runs never count.
    const fakes: UxEvidenceKind[] = ['SCREENSHOT', 'MOCKUP', 'COMPONENT_TEST', 'DEVELOPER_RUN', 'EMULATED_RUN'];
    const faked = await run([WIREFLOW, ...UX_COMPLETION_FACETS.map((f, i) => record(fakes[i % fakes.length], f, 10 + i))]);
    expect(faked.verdict.completion).toBe('BLOCKED');
    expect(faked.verdict.missing).toEqual([...UX_COMPLETION_FACETS]);
    expect(faked.verdict.ignored.every((x) => x.reason === 'NOT_EVIDENCE')).toBe(true);
    expect(faked.text).toContain('Not counted');

    // 3. Each single missing facet blocks the completion claim on its own.
    for (const facet of UX_COMPLETION_FACETS) {
      const records = [WIREFLOW, ...UX_COMPLETION_FACETS.filter((f) => f !== facet).map((f) => REAL[f])];
      const v = releaseGateVerdict(JOURNEY, records);
      expect(v.completion, `missing ${facet} must block`).toBe('BLOCKED');
      expect(v.missing).toEqual([facet]);
    }
    const missingRecovery = await run([WIREFLOW, REAL.LOCALE, REAL.STATE, REAL.ACCESSIBILITY, REAL.REPRESENTATIVE_TASK]);
    expect(missingRecovery.text).toContain('Blocked');
    expect(missingRecovery.text).toContain('Recovery');

    // 4. A failed run, an artifact-less record or another journey's record never counts.
    const weak = releaseGateVerdict(JOURNEY, [
      WIREFLOW,
      { ...REAL.LOCALE, result: 'FAIL' },
      { ...REAL.STATE, artifactDigest: '' },
      { ...REAL.ACCESSIBILITY, journeyId: 'other-journey' },
      REAL.RECOVERY,
      REAL.REPRESENTATIVE_TASK,
    ]);
    expect(weak.completion).toBe('BLOCKED');
    expect(weak.missing).toEqual(['LOCALE', 'STATE', 'ACCESSIBILITY']);

    // 5. Complete evidence lifts this gate only; it is never shown as an approval.
    const complete = await run([WIREFLOW, ...UX_COMPLETION_FACETS.map((f) => REAL[f])]);
    expect(complete.verdict.completion).toBe('EVIDENCE_COMPLETE');
    expect(complete.text).toContain('Evidence complete (not an approval)');
    expect(complete.text).not.toMatch(/\bapproved\b|\breleased\b|\baccepted\b/i);

    // 6. Wireflow review is never a completion facet, whatever it is labelled.
    const wireflowAsFacets = releaseGateVerdict(
      JOURNEY,
      UX_COMPLETION_FACETS.map((f, i) => record('WIREFLOW_REVIEW', f, 30 + i)),
    );
    expect(wireflowAsFacets.completion).toBe('BLOCKED');
  });

  test('recorded release evidence (when supplied) is evaluated by the same gate', async () => {
    const file = process.env.UX_RELEASE_EVIDENCE_FILE;
    // skip-ledger: audit-S1
    test.skip(!file, 'NOT VERIFIED: UX_RELEASE_EVIDENCE_FILE (release-tooling export of ux_evidence_records) is unset.');
    const records = JSON.parse(readFileSync(file!, 'utf8')) as UxEvidenceRecord[];
    const journeys = Array.from(new Set(records.map((r) => r.journeyId)));
    for (const j of journeys) {
      const v = releaseGateVerdict(j, records);
      test.info().annotations.push({ type: 'ux-release-gate', description: JSON.stringify(v) });
      // Consistency: a claim is never complete while any facet is missing.
      expect(v.completion === 'EVIDENCE_COMPLETE').toBe(v.missing.length === 0);
    }
  });
});
