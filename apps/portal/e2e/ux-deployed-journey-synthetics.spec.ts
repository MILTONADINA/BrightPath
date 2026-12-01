import { createHash } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import {
  outcomeClaimVerdict,
  UX_OUTCOME_REQUIREMENTS,
  type UxEvidenceKind,
  type UxEvidenceRecord,
} from '../src/lib/ux/ux-evidence-gates';
import { UX_HARNESS_NOT_SERVED, uxHarnessServed } from './ux-harness-served';

/**
 * Feature 40 FR-014 / US-40.4: a production UX claim binds the deployed
 * artifact and observed recovery. A green component test never supports a
 * user-success claim; only an exact deployed-journey synthetic, an approved
 * outcome signal, a rollback/disable rehearsal and a closed observation
 * window, all for the same environment (and the same deployed artifact for
 * the synthetic and the window), support it, and only for that environment.
 * Product analytics and session replay stay off (LB-26): no RUM is used.
 */

const HARNESS = '/src/tests/ux/harness/ux-harness.html';
const JOURNEY = 'attendance-register';
const ARTIFACT = 'a'.repeat(64);
const OTHER_ARTIFACT = 'b'.repeat(64);
const d = (n: number) => n.toString(16).padStart(64, '0');

function ev(kind: UxEvidenceKind, n: number, environment = 'staging', deployedArtifactDigest: string | undefined = ARTIFACT): UxEvidenceRecord {
  return { journeyId: JOURNEY, kind, artifactDigest: d(n), result: 'PASS', environment, deployedArtifactDigest, recordedAt: '2026-11-12T00:00:00Z' };
}

const FULL_STAGING: UxEvidenceRecord[] = [
  ev('DEPLOYED_SYNTHETIC', 1),
  ev('OUTCOME_SIGNAL', 2),
  ev('ROLLBACK_REHEARSAL', 3),
  ev('OBSERVATION_WINDOW', 4),
];

async function renderClaim(page: Page, records: UxEvidenceRecord[], claim: { environment: string; deployedArtifactDigest: string }) {
  await page.addInitScript(
    ({ r, c }) => {
      const w = window as Window & { __uxEvidence?: unknown; __uxClaim?: unknown };
      w.__uxEvidence = r;
      w.__uxClaim = c;
    },
    { r: records, c: claim },
  );
  await page.goto(`${HARNESS}?scenario=outcome-claim`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => (window as Window & { __uxHarnessReady?: string }).__uxHarnessReady === 'outcome-claim');
  return (await page.locator('[data-ux-gate="outcome"]').innerText()).replace(/\s+/g, ' ');
}

test.describe('BPA-UX-ACCESSIBILITY D3', () => {
  // skip-ledger: audit-S1
  test.skip(process.env.E2E_SERVE_BUILD === 'true', 'NOT VERIFIED here: the UX harness is served only by the Vite dev server.');
  // A built staging portal answers the harness path with the SPA index; probe it and skip with a reason.
  test.beforeEach(async ({ request }, testInfo) => {
    testInfo.skip(!(await uxHarnessServed(request)), UX_HARNESS_NOT_SERVED);
  });
  test('BP-UX-OUTCOME-OBSERVATION-AC-001: green component test cannot claim user success; deployed synthetics and observation support only their environment', async ({ browser }) => {
    const show = async (records: UxEvidenceRecord[], claim: { environment: string; deployedArtifactDigest: string }) => {
      const context = await browser.newContext();
      const text = await renderClaim(await context.newPage(), records, claim);
      await context.close();
      return text;
    };
    const staging = { environment: 'staging', deployedArtifactDigest: ARTIFACT };

    // 1. A green component suite (and screenshots or developer runs) supports nothing.
    const componentOnly = [ev('COMPONENT_TEST', 10), ev('SCREENSHOT', 11), ev('DEVELOPER_RUN', 12)];
    const v1 = outcomeClaimVerdict(JOURNEY, staging, componentOnly);
    expect(v1.status).toBe('NOT_SUPPORTED');
    expect(v1.missing).toEqual([...UX_OUTCOME_REQUIREMENTS]);
    expect(v1.ignored.map((x) => x.reason)).toEqual(['NOT_EVIDENCE', 'NOT_EVIDENCE', 'NOT_EVIDENCE']);
    const t1 = await show(componentOnly, staging);
    expect(t1).toContain('Not supported');
    expect(t1).toContain('Not counted');

    // 2. Full evidence supports the claim for its own environment and artifact only.
    expect(outcomeClaimVerdict(JOURNEY, staging, FULL_STAGING).status).toBe('SUPPORTED');
    const t2 = await show(FULL_STAGING, staging);
    expect(t2).toContain('Supported for this environment only: staging');

    // 3. It never transfers to another environment ...
    const prod = outcomeClaimVerdict(JOURNEY, { environment: 'production', deployedArtifactDigest: ARTIFACT }, FULL_STAGING);
    expect(prod.status).toBe('NOT_SUPPORTED');
    expect(prod.ignored.every((x) => x.reason === 'OTHER_ENVIRONMENT')).toBe(true);
    expect(await show(FULL_STAGING, { environment: 'production', deployedArtifactDigest: ARTIFACT })).toContain('Not supported');

    // ... nor to another deployed artifact in the same environment.
    const otherBuild = outcomeClaimVerdict(JOURNEY, { environment: 'staging', deployedArtifactDigest: OTHER_ARTIFACT }, FULL_STAGING);
    expect(otherBuild.status).toBe('NOT_SUPPORTED');
    expect(otherBuild.missing).toEqual(['DEPLOYED_SYNTHETIC', 'OBSERVATION_WINDOW']);

    // 4. Each requirement is necessary: drop one and the claim fails.
    for (const kind of UX_OUTCOME_REQUIREMENTS) {
      const v = outcomeClaimVerdict(JOURNEY, staging, FULL_STAGING.filter((r) => r.kind !== kind));
      expect(v.status, `without ${kind} the claim is unsupported`).toBe('NOT_SUPPORTED');
      expect(v.missing).toEqual([kind]);
    }
    // A failed synthetic or rehearsal is not a pass.
    const failed = FULL_STAGING.map((r) => (r.kind === 'ROLLBACK_REHEARSAL' ? { ...r, result: 'FAIL' as const } : r));
    expect(outcomeClaimVerdict(JOURNEY, staging, failed).status).toBe('NOT_SUPPORTED');
  });

  test('a deployed-journey synthetic binds the artifact it ran against and alone supports no claim', async ({ browser }) => {
    const target = process.env.UX_SYNTHETIC_TARGET_URL;
    const environment = process.env.UX_SYNTHETIC_ENVIRONMENT;
    // skip-ledger: audit-S1
    test.skip(!target || !environment, 'NOT VERIFIED: UX_SYNTHETIC_TARGET_URL and UX_SYNTHETIC_ENVIRONMENT are unset (no deployed target).');
    if (!target || !environment) return; // test.skip throws; this only narrows the types
    const context = await browser.newContext({ baseURL: target });
    const page = await context.newPage();
    const index = await page.request.get('/');
    expect(index.ok(), 'the deployed entry document is served').toBe(true);
    const deployedArtifactDigest = createHash('sha256').update(await index.body()).digest('hex');
    const expected = process.env.UX_SYNTHETIC_ARTIFACT_DIGEST;
    if (expected) expect(deployedArtifactDigest, 'the synthetic ran against a different deployed artifact').toBe(expected);

    const started = Date.now();
    await page.goto('/auth', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('input[type="password"]').first()).toBeVisible({ timeout: 30_000 });
    const record: UxEvidenceRecord = {
      journeyId: 'public-sign-in',
      kind: 'DEPLOYED_SYNTHETIC',
      artifactDigest: createHash('sha256').update(`${environment}|${deployedArtifactDigest}|${started}`).digest('hex'),
      result: 'PASS',
      environment,
      deployedArtifactDigest,
      recordedAt: new Date(started).toISOString(),
    };
    await context.close();
    test.info().annotations.push({ type: 'ux-deployed-synthetic', description: JSON.stringify({ ...record, latencyMs: Date.now() - started }) });

    const verdict = outcomeClaimVerdict('public-sign-in', { environment, deployedArtifactDigest }, [record]);
    expect(verdict.status, 'one synthetic is not an outcome claim').toBe('NOT_SUPPORTED');
    expect(verdict.missing).toEqual(['OUTCOME_SIGNAL', 'ROLLBACK_REHEARSAL', 'OBSERVATION_WINDOW']);
  });
});
