import { spawnSync } from 'child_process';
import path from 'path';
import { ChildConsentPolicyService } from './child-consent-policy.service';

/**
 * Regression spec, module students. Age for the minor gate must not depend on
 * the server's zone (INV-TIME-001).
 *
 * Jest's sandbox gives each test file a private copy of `process.env`, so
 * assigning `process.env.TZ` in-process does NOT change Date's zone (proved by
 * the harness-sanity test below on the pre-change spec). The real service
 * therefore runs in a child process with TZ set, loaded through `ts-node`
 * (a backend dependency, present in the backend-only canonical container; the
 * earlier `tsx` is a root-only devDependency). The child pins `new Date()` to
 * 2025-05-07T12:00:00Z so the only variable is the zone.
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
const m = require(process.env.SVC_PATH);
const s = new m.ChildConsentPolicyService({});
const out = s.assessMinor(process.env.DOB, { enabled: true, minorAgeThreshold: 13, consentBasis: 'school_authorization', requireGuardianForMinor: true });
console.log('RESULT:' + JSON.stringify(out) + ':TZHOUR:' + new RealDate(FIXED).getHours());
`;

function runInZone(tz: string, dob: string): { out: string; hour: number } {
  const run = spawnSync(
    process.execPath,
    ['-r', 'ts-node/register/transpile-only', '-e', CHILD],
    {
      cwd: BACKEND_ROOT,
      encoding: 'utf8',
      env: { ...process.env, TZ: tz, SVC_PATH: SERVICE_PATH, DOB: dob },
      timeout: 60_000,
    },
  );
  if (run.status !== 0) throw new Error(`child failed: ${run.stderr}`);
  const line = run.stdout.split('\n').find((l) => l.startsWith('RESULT:'));
  const m = /^RESULT:(.*):TZHOUR:(\d+)$/.exec(line ?? '');
  if (!m) throw new Error(`unparseable child output: ${run.stdout}`);
  return { out: m[1], hour: Number(m[2]) };
}

const assessInZone = (tz: string, dob: string): string =>
  runInZone(tz, dob).out;

describe('students: minor age is zone-independent (INV-TIME-001)', () => {
  it('harness sanity: the child really runs in the requested zone', () => {
    expect(runInZone('UTC', '2000-01-01').hour).toBe(12);
    expect(runInZone('America/Chicago', '2000-01-01').hour).toBe(7);
  }, 120_000);

  it('DOB 2012-05-08 at 2025-05-07T12:00Z is classified the same in UTC and Chicago', () => {
    const utc = assessInZone('UTC', '2012-05-08');
    const chicago = assessInZone('America/Chicago', '2012-05-08');
    expect(chicago).toBe(utc);
    expect(utc).toBe('{"age":12,"isMinor":true}');
  }, 120_000);

  it('the child process exercises the same service the backend ships', () => {
    // In-process the zone cannot be varied (see above), but the shape the child
    // reports must be the real service's output for an unambiguous adult DOB.
    const local = new ChildConsentPolicyService({} as never).assessMinor(
      '1990-01-01',
      {
        enabled: true,
        minorAgeThreshold: 13,
        consentBasis: 'school_authorization',
        requireGuardianForMinor: true,
      } as never,
    );
    expect(local).toEqual(expect.objectContaining({ isMinor: false }));
    expect(Object.keys(JSON.parse(assessInZone('UTC', '1990-01-01')))).toEqual(
      Object.keys(local),
    );
  }, 120_000);

  it('positive control: an adult DOB stays adult in both zones', () => {
    const utc = assessInZone('UTC', '2000-01-01');
    const chicago = assessInZone('America/Chicago', '2000-01-01');
    expect(chicago).toBe(utc);
    expect(utc).toBe('{"age":25,"isMinor":false}');
  }, 120_000);
});
