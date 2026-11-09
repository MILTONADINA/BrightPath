import { spawnSync } from 'child_process';
import path from 'path';

/**
 * Convergence repro, module students (cycles 1-2). Age for the minor gate
 * must not depend on the server's zone (INV-TIME-001).
 *
 * Jest's sandbox does not propagate `process.env.TZ` to the real process, so
 * the real service runs in a child process with TZ set. The child pins `new
 * Date()` to 2025-05-07T12:00:00Z so the only variable is the zone.
 */

const BACKEND_ROOT = path.resolve(__dirname, '..', '..');
const SERVICE_PATH = path.resolve(__dirname, 'child-consent-policy.service.ts');

const CHILD = `
const RealDate = Date;
const FIXED = RealDate.parse('2025-05-07T12:00:00Z');
globalThis.Date = class extends RealDate {
  constructor(...a) { if (a.length === 0) super(FIXED); else super(...a); }
  static now() { return FIXED; }
};
const m = await import(process.env.SVC_PATH);
const s = new m.ChildConsentPolicyService({});
const out = s.assessMinor('2012-05-08', { enabled: true, minorAgeThreshold: 13, consentBasis: 'school_authorization', requireGuardianForMinor: true });
console.log(JSON.stringify(out));
`;

function assessInZone(tz: string): string {
  const run = spawnSync(
    process.execPath,
    ['--import', 'tsx', '--input-type=module', '-e', CHILD],
    {
      cwd: BACKEND_ROOT,
      encoding: 'utf8',
      env: { ...process.env, TZ: tz, SVC_PATH: SERVICE_PATH },
      timeout: 60_000,
    },
  );
  if (run.status !== 0) throw new Error(`child failed: ${run.stderr}`);
  return run.stdout.trim().split('\n').pop() ?? '';
}

describe('students repro: minor age is zone-independent (INV-TIME-001)', () => {
  it('DOB 2012-05-08 at 2025-05-07T12:00Z is classified the same in UTC and Chicago', () => {
    const utc = assessInZone('UTC');
    const chicago = assessInZone('America/Chicago');
    expect(chicago).toBe(utc);
  }, 120_000);
});
