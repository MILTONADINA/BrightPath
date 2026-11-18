import { readFileSync, readdirSync, statSync } from 'fs';
import { join } from 'path';
import {
  RELEASE_NAMED_LOW_END_DEVICE,
  SIGNED_RELEASE_PROFILE_AUTHORITY,
  attendanceNarrowingVerdict,
} from './release-evidence-admission.helper';

/**
 * Feature 40 FR-004. No attendance journey id is named in the spec,
 * BLUEPRINT.md or the release profile (OWNER-UX-001-Q2). The path stays
 * disabled and denies by default: no @ReleaseJourney tag, no named device,
 * and a missing measurement withdraws the rows.
 */
function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (name.endsWith('.ts') && !name.endsWith('.spec.ts')) out.push(path);
  }
  return out;
}

describe('FR-004 attendance journey is denied until a journey id exists', () => {
  it('FR-004 attendance controllers carry no ReleaseJourney tag', () => {
    const root = join(__dirname, '../../attendance');
    const tagged = walk(root).filter((file) =>
      readFileSync(file, 'utf8').includes('@ReleaseJourney'),
    );
    expect(tagged).toEqual([]);
    expect(RELEASE_NAMED_LOW_END_DEVICE).toBeNull();
    expect(SIGNED_RELEASE_PROFILE_AUTHORITY).toBe(false);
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
