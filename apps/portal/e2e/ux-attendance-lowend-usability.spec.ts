import { createHash } from 'node:crypto';
import type { Page } from '@playwright/test';
import { authRequirements, expect, test } from './auth.fixture';
import {
  attendanceResearchVerdict,
  UX_ATTENDANCE_CONDITIONS,
  UX_ATTENDANCE_REGISTER_SIZE,
  UX_CONSTRAINED_NETWORK,
  UX_LOWEND_CPU_SLOWDOWN,
  type UxAttendanceCondition,
  type UxAttendanceSession,
  type UxRegisterCommitMeasurement,
} from '../src/lib/ux/ux-evidence-gates';

/**
 * Feature 40 FR-003 / FR-004 / US-40.4 (SC-005).
 *
 * Runs on an EMULATED low-end Android phone (360 x 740, touch, 4x CPU
 * slowdown) over a constrained network no better than Lighthouse "Slow 4G".
 * The emulation exercises the portal attendance journey (OWNER-UX-001-Q2) and
 * asserts the evidence gate: an emulated run, a developer session or a
 * screenshot NEVER stands in for independent teacher sessions on the named
 * phone (OWNER-UX-001-DEVICE, still undecided), and a measured 50-learner
 * commit that fails on the named phone withdraws the attendance rows.
 * Real sessions are operator-held evidence; this spec cannot produce them.
 */

const HARNESS = '/src/tests/ux/harness/ux-harness.html';
const ANDROID_UA =
  'Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36';
const NAMED = 'NAMED-PHONE-PLACEHOLDER';
const d = (n: number) => n.toString(16).padStart(64, '0');

test.use({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: ANDROID_UA });

async function constrain(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: UX_CONSTRAINED_NETWORK.rttMs,
    downloadThroughput: (UX_CONSTRAINED_NETWORK.downloadKbps * 1024) / 8,
    uploadThroughput: (UX_CONSTRAINED_NETWORK.uploadKbps * 1024) / 8,
  });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: UX_LOWEND_CPU_SLOWDOWN });
}

function session(condition: UxAttendanceCondition, n: number, over: Partial<UxAttendanceSession> = {}): UxAttendanceSession {
  return {
    kind: 'USABILITY_SESSION',
    participant: 'INDEPENDENT_TEACHER',
    device: NAMED,
    network: 'CONSTRAINED',
    condition,
    outcome: 'COMPLETED',
    artifactDigest: d(n),
    ...over,
  };
}
const ALL_SESSIONS = UX_ATTENDANCE_CONDITIONS.map((c, i) => session(c, i + 1));
const COMMIT: UxRegisterCommitMeasurement = {
  kind: 'JOURNEY_RUN',
  device: NAMED,
  network: 'CONSTRAINED',
  learners: UX_ATTENDANCE_REGISTER_SIZE,
  completed: true,
  artifactDigest: d(99),
};

async function renderGate(page: Page, input: { namedDevice: string | null; sessions: UxAttendanceSession[]; commit: UxRegisterCommitMeasurement | null }) {
  await page.addInitScript((i) => {
    (window as Window & { __uxAttendance?: unknown }).__uxAttendance = i;
  }, input);
  await page.goto(`${HARNESS}?scenario=attendance-gate`, { waitUntil: 'domcontentloaded', timeout: 180_000 });
  await page.waitForFunction(() => (window as Window & { __uxHarnessReady?: string }).__uxHarnessReady === 'attendance-gate', undefined, { timeout: 180_000 });
  return (await page.locator('[data-ux-gate="attendance"]').innerText()).replace(/\s+/g, ' ');
}

test.describe('BPA-UX-ACCESSIBILITY D3', () => {
  // skip-ledger: attendance-S1
  test.skip(process.env.E2E_SERVE_BUILD === 'true', 'NOT VERIFIED here: the UX harness is served only by the Vite dev server.');

  test('BP-UX-ATTENDANCE-RESEARCH-AC-001: independent teacher sessions on the target low-end device cover gloves, text scale, screen reader, bulk confirmation and roster drift', async ({ browser }) => {
    test.setTimeout(300_000);
    // The first render runs under the constrained profile; the unbundled Vite
    // dev harness is slow there, so later renders skip the throttling.
    const show = async (input: Parameters<typeof renderGate>[1], constrained = false) => {
      const context = await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, userAgent: ANDROID_UA });
      const page = await context.newPage();
      if (constrained) await constrain(page);
      const text = await renderGate(page, input);
      await context.close();
      return text;
    };
    const emulated: UxRegisterCommitMeasurement = { ...COMMIT, kind: 'EMULATED_RUN', device: 'playwright-emulated-android' };

    // 1. Today: no named phone, and an emulated run only. Blocked; the emulation is not counted.
    const today = attendanceResearchVerdict({ namedDevice: null, sessions: [], commit: emulated });
    expect(today.status).toBe('BLOCKED');
    expect(today.namedDeviceDecided).toBe(false);
    expect(today.commitMeasured).toBe(false);
    expect(today.ignored).toContainEqual({ kind: 'EMULATED_RUN', reason: 'EMULATION_IS_NOT_A_SESSION' });
    const t1 = await show({ namedDevice: null, sessions: [], commit: emulated }, true);
    expect(t1).toContain('Blocked');
    expect(t1).toContain('Named low-end Android phone');
    expect(t1).toContain('Emulation is not a session');

    // 2. Developer success, screenshots and emulation never satisfy any condition.
    const fakes = [
      ...UX_ATTENDANCE_CONDITIONS.map((c, i) => session(c, 20 + i, { participant: 'DEVELOPER' })),
      ...UX_ATTENDANCE_CONDITIONS.map((c, i) => session(c, 30 + i, { kind: 'SCREENSHOT' })),
      ...UX_ATTENDANCE_CONDITIONS.map((c, i) => session(c, 40 + i, { kind: 'EMULATED_RUN' })),
    ];
    const faked = attendanceResearchVerdict({ namedDevice: NAMED, sessions: fakes, commit: COMMIT });
    expect(faked.status).toBe('BLOCKED');
    expect(faked.missingConditions).toEqual([...UX_ATTENDANCE_CONDITIONS]);

    // 3. Each condition needs its own recorded session on the named phone over the constrained network.
    for (const c of UX_ATTENDANCE_CONDITIONS) {
      const v = attendanceResearchVerdict({ namedDevice: NAMED, sessions: ALL_SESSIONS.filter((s) => s.condition !== c), commit: COMMIT });
      expect(v.status, `missing ${c}`).toBe('BLOCKED');
      expect(v.missingConditions).toEqual([c]);
    }
    const otherPhone = attendanceResearchVerdict({ namedDevice: NAMED, sessions: ALL_SESSIONS.map((s) => ({ ...s, device: 'DEV-FLAGSHIP' })), commit: COMMIT });
    expect(otherPhone.missingConditions).toEqual([...UX_ATTENDANCE_CONDITIONS]);
    const fastNet = attendanceResearchVerdict({ namedDevice: NAMED, sessions: ALL_SESSIONS.map((s) => ({ ...s, network: 'UNCONSTRAINED' as const })), commit: COMMIT });
    expect(fastNet.status).toBe('BLOCKED');

    // 4. The 50-learner commit: unmeasured or under-sized blocks; a failed commit withdraws the rows.
    expect(attendanceResearchVerdict({ namedDevice: NAMED, sessions: ALL_SESSIONS, commit: null }).status).toBe('BLOCKED');
    expect(attendanceResearchVerdict({ namedDevice: NAMED, sessions: ALL_SESSIONS, commit: { ...COMMIT, learners: 49 } }).status).toBe('BLOCKED');
    expect(attendanceResearchVerdict({ namedDevice: NAMED, sessions: ALL_SESSIONS, commit: { ...COMMIT, network: 'UNCONSTRAINED' } }).status).toBe('BLOCKED');
    const failedCommit = { ...COMMIT, completed: false };
    expect(attendanceResearchVerdict({ namedDevice: NAMED, sessions: ALL_SESSIONS, commit: failedCommit }).status).toBe('WITHDRAW_ATTENDANCE_ROWS');
    expect(await show({ namedDevice: NAMED, sessions: ALL_SESSIONS, commit: failedCommit })).toContain('Withdraw attendance rows');

    // 5. Only complete, recorded evidence on the named phone lifts the gate (never an approval).
    expect(attendanceResearchVerdict({ namedDevice: NAMED, sessions: ALL_SESSIONS, commit: COMMIT }).status).toBe('EVIDENCE_COMPLETE');
    expect(await show({ namedDevice: NAMED, sessions: ALL_SESSIONS, commit: COMMIT })).toContain('Evidence complete (not an approval)');
  });
});

test.describe('BPA-UX-ACCESSIBILITY D3 emulated 50-learner register commit', () => {
  const classId = process.env.E2E_ATTENDANCE_CLASS_ID;
  // skip-ledger: attendance-S1
  test.skip(!authRequirements.teacher.available, authRequirements.teacher.notVerified);
  // skip-ledger: attendance-S1
  test.skip(!classId, 'NOT VERIFIED: E2E_ATTENDANCE_CLASS_ID (a seeded class with at least 50 enrolled learners) is unset.');

  test('a 50-learner register commit over the constrained profile is measured as EMULATED evidence only', async ({ teacherPage: page }) => {
    test.setTimeout(600_000);
    await constrain(page);
    const date = process.env.E2E_ATTENDANCE_DATE;
    const started = Date.now();
    await page.goto(`/attendance/mark/${classId}${date ? `?date=${encodeURIComponent(date)}` : ''}`, { waitUntil: 'domcontentloaded' });
    const statuses = page.getByRole('main').getByRole('combobox');
    await expect(statuses.first()).toBeVisible({ timeout: 120_000 });
    const learners = await statuses.count();
    expect(learners, 'the seeded class must hold a full register').toBeGreaterThanOrEqual(UX_ATTENDANCE_REGISTER_SIZE);
    for (let i = 0; i < learners; i += 1) {
      await statuses.nth(i).click();
      await page.getByRole('option', { name: /^present$/i }).click();
    }
    const save = page.getByRole('button', { name: /save attendance/i });
    await expect(save).toBeEnabled({ timeout: 60_000 });
    const [response] = await Promise.all([
      page.waitForResponse((r) => r.request().method() !== 'GET' && /\/api\/v1\/.*attendance/i.test(r.url()), { timeout: 300_000 }),
      save.click(),
    ]);
    const completed = response.ok();
    const elapsedMs = Date.now() - started;
    const measurement: UxRegisterCommitMeasurement = {
      kind: 'EMULATED_RUN',
      device: 'playwright-emulated-android',
      network: 'CONSTRAINED',
      learners,
      completed,
      artifactDigest: createHash('sha256').update(`${classId}|${learners}|${elapsedMs}|${completed}`).digest('hex'),
    };
    test.info().annotations.push({ type: 'ux-emulated-register-commit', description: JSON.stringify({ ...measurement, elapsedMs }) });
    expect(completed, 'the emulated register commit must complete end to end').toBe(true);

    // The gate never accepts this run as the named-phone measurement.
    const verdict = attendanceResearchVerdict({ namedDevice: process.env.UX_NAMED_PHONE || null, sessions: ALL_SESSIONS, commit: measurement });
    expect(verdict.commitMeasured).toBe(false);
    expect(verdict.status).not.toBe('EVIDENCE_COMPLETE');
    expect(verdict.ignored).toContainEqual({ kind: 'EMULATED_RUN', reason: 'EMULATION_IS_NOT_A_SESSION' });
  });
});
