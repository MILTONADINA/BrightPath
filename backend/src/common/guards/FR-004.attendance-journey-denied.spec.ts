// INV-VERIFY-024-CLASS: Walks every attendance controller and asserts each tagged controller carries only the attendance release journey.
import { readFileSync, readdirSync, statSync } from 'fs';
import { join } from 'path';
import {
  RELEASE_NAMED_LOW_END_DEVICE,
  SIGNED_RELEASE_PROFILE_AUTHORITY,
  attendanceNarrowingVerdict,
  releaseEvidenceDecision,
} from './release-evidence-admission.helper';
import {
  JOURNEY_ATTENDANCE_001,
  releaseJourneyAdmission,
} from './release-journey.registry';

/**
 * Feature 40 FR-004. Owner decision 2026-11-17 names JOURNEY-ATTENDANCE-001.
 * The portal attendance controllers carry that tag. The release profile stays
 * online-only, an unmeasured register is withdrawn, and any other journey id
 * is denied.
 */
const PORTAL_ATTENDANCE_CONTROLLERS = [
  'attendance-commit-read.controller.ts',
  'attendance-configured-commit.controller.ts',
  'attendance-configured-session.controller.ts',
  'attendance-correction.controller.ts',
  'attendance-markable-classes.controller.ts',
  'attendance-policy.controller.ts',
  'attendance-register-correction.controller.ts',
  'attendance-sessions.controller.ts',
  'attendance-stats.controller.ts',
  'attendance-write.controller.ts',
  'attendance.controller.ts',
];

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (name.endsWith('.controller.ts')) out.push(path);
  }
  return out;
}

describe('FR-004 attendance journey JOURNEY-ATTENDANCE-001', () => {
  it('FR-004 portal attendance controllers carry only the named journey', () => {
    const controllers = walk(join(__dirname, '../../attendance'));
    const tagged = controllers.filter((file) =>
      readFileSync(file, 'utf8').includes('@ReleaseJourney'),
    );
    expect(tagged.map((file) => file.split('/').pop()).sort()).toEqual(
      [...PORTAL_ATTENDANCE_CONTROLLERS].sort(),
    );
    for (const file of tagged) {
      const source = readFileSync(file, 'utf8');
      expect(source).toContain('@ReleaseJourney(JOURNEY_ATTENDANCE_001)');
      expect(source.match(/@ReleaseJourney\([^)]*\)/g)).toEqual([
        '@ReleaseJourney(JOURNEY_ATTENDANCE_001)',
      ]);
    }
  });

  it('FR-004 the named journey is online-only and every other id is denied', () => {
    expect(releaseJourneyAdmission(JOURNEY_ATTENDANCE_001)).toEqual({
      admitted: true,
      onlineOnly: true,
      offlineEnabled: false,
      profile: 'FIRST_SCHOOL_PORTAL_V1',
    });
    for (const outsider of [
      'JOURNEY-ADMISSION-001',
      'JOURNEY-RESEARCH-001',
      'JOURNEY-OTHER',
      '',
    ]) {
      expect(releaseJourneyAdmission(outsider)).toEqual({
        admitted: false,
        onlineOnly: true,
        offlineEnabled: false,
        profile: null,
      });
    }
    expect(SIGNED_RELEASE_PROFILE_AUTHORITY).toBe(false);
    expect(RELEASE_NAMED_LOW_END_DEVICE).toBeNull();
    const outside = releaseEvidenceDecision(
      'JOURNEY-OTHER',
      null,
      'node:production',
    );
    expect(outside.serve).toBe(false);
    expect(outside.reason).toBe('NO_EVIDENCE');
  });

  it('FR-004 a register without a named-phone measurement is withdrawn', () => {
    const receipt = attendanceNarrowingVerdict({
      rows: ['attendance.register'],
      measurement: null,
    });
    expect(receipt).toMatchObject({
      kind: 'NARROWING_RECEIPT',
      reason: 'REGISTER_COMMIT_NOT_PROVEN',
      withdrawn_rows: ['attendance.register'],
    });
  });
});
