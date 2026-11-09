import { spawnSync } from 'child_process';
import path from 'path';

/**
 * Regression spec, module students. Age for the minor gate must not depend on
 * the server's zone (INV-TIME-001).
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
const out = s.assessMinor(process.env.DOB, { enabled: true, minorAgeThreshold: 13, consentBasis: 'school_authorization', requireGuardianForMinor: true });
console.log(JSON.stringify(out));
`;

function assessInZone(tz: string, dob: string): string {
  const run = spawnSync(
    process.execPath,
    ['--import', 'tsx', '--input-type=module', '-e', CHILD],
    {
      cwd: BACKEND_ROOT,
      encoding: 'utf8',
      env: { ...process.env, TZ: tz, SVC_PATH: SERVICE_PATH, DOB: dob },
      timeout: 60_000,
    },
  );
  if (run.status !== 0) throw new Error(`child failed: ${run.stderr}`);
  return run.stdout.trim().split('\n').pop() ?? '';
}

describe('students: minor age is zone-independent (INV-TIME-001)', () => {
  it('DOB 2012-05-08 at 2025-05-07T12:00Z is classified the same in UTC and Chicago', () => {
    const utc = assessInZone('UTC', '2012-05-08');
    const chicago = assessInZone('America/Chicago', '2012-05-08');
    expect(chicago).toBe(utc);
    expect(utc).toBe('{"age":12,"isMinor":true}');
  }, 120_000);

  it('positive control: an adult DOB stays adult in both zones', () => {
    const utc = assessInZone('UTC', '2000-01-01');
    const chicago = assessInZone('America/Chicago', '2000-01-01');
    expect(chicago).toBe(utc);
    expect(utc).toBe('{"age":25,"isMinor":false}');
  }, 120_000);
});
