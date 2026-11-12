/**
 * FR-003 (BP-UX-ATTENDANCE-RESEARCH-001): attendance usability is proved only
 * by independent teacher sessions on the named low-end Android phone over the
 * constrained network, covering gloves/one-hand, text scale, screen reader,
 * bulk confirmation and roster drift. Screenshots, emulation and developer
 * success are insufficient.
 */
import { describe, expect, it } from 'vitest';
import {
  attendanceResearchVerdict,
  UX_ATTENDANCE_CONDITIONS,
  type UxAttendanceSession,
  type UxRegisterCommitMeasurement,
} from '@/lib/ux/ux-evidence-gates';
import { hex } from './ux-test-utils';

const PHONE = 'NAMED-PHONE';
const s = (condition: UxAttendanceSession['condition'], n: number, over: Partial<UxAttendanceSession> = {}): UxAttendanceSession => ({
  kind: 'USABILITY_SESSION',
  participant: 'INDEPENDENT_TEACHER',
  device: PHONE,
  network: 'CONSTRAINED',
  condition,
  outcome: 'COMPLETED',
  artifactDigest: hex(n),
  ...over,
});
const all = UX_ATTENDANCE_CONDITIONS.map((c, i) => s(c, i + 1));
const commit: UxRegisterCommitMeasurement = { kind: 'JOURNEY_RUN', device: PHONE, network: 'CONSTRAINED', learners: 50, completed: true, artifactDigest: hex(77) };

describe('BPA-UX-ACCESSIBILITY D3 FR-003', () => {
  it('covers exactly the five research conditions', () => {
    expect(UX_ATTENDANCE_CONDITIONS).toEqual(['GLOVES_OR_ONE_HAND', 'TEXT_SCALE', 'SCREEN_READER', 'BULK_CONFIRMATION', 'ROSTER_DRIFT']);
  });

  it('stays blocked until the named phone is decided', () => {
    const v = attendanceResearchVerdict({ namedDevice: null, sessions: all, commit });
    expect(v.status).toBe('BLOCKED');
    expect(v.namedDeviceDecided).toBe(false);
  });

  it('counts only independent teachers on the named phone over the constrained network', () => {
    const developer = attendanceResearchVerdict({ namedDevice: PHONE, sessions: all.map((x) => ({ ...x, participant: 'DEVELOPER' as const })), commit });
    expect(developer.missingConditions).toEqual([...UX_ATTENDANCE_CONDITIONS]);
    const screenshots = attendanceResearchVerdict({ namedDevice: PHONE, sessions: all.map((x) => ({ ...x, kind: 'SCREENSHOT' as const })), commit });
    expect(screenshots.missingConditions).toEqual([...UX_ATTENDANCE_CONDITIONS]);
    const emulated = attendanceResearchVerdict({ namedDevice: PHONE, sessions: all.map((x) => ({ ...x, kind: 'EMULATED_RUN' as const })), commit });
    expect(emulated.ignored.every((x) => x.reason === 'EMULATION_IS_NOT_A_SESSION')).toBe(true);
    const otherPhone = attendanceResearchVerdict({ namedDevice: PHONE, sessions: all.map((x) => ({ ...x, device: 'FLAGSHIP' })), commit });
    expect(otherPhone.ignored.every((x) => x.reason === 'NOT_NAMED_DEVICE')).toBe(true);
    const wifi = attendanceResearchVerdict({ namedDevice: PHONE, sessions: all.map((x) => ({ ...x, network: 'UNCONSTRAINED' as const })), commit });
    expect(wifi.missingConditions).toEqual([...UX_ATTENDANCE_CONDITIONS]);
    const noArtifact = attendanceResearchVerdict({ namedDevice: PHONE, sessions: all.map((x) => ({ ...x, artifactDigest: 'screenshot.png' })), commit });
    expect(noArtifact.ignored.every((x) => x.reason === 'NO_ARTIFACT')).toBe(true);
  });

  it('every condition needs a recorded session; a failed session is still a recorded outcome', () => {
    for (const c of UX_ATTENDANCE_CONDITIONS) {
      const v = attendanceResearchVerdict({ namedDevice: PHONE, sessions: all.filter((x) => x.condition !== c), commit });
      expect(v.missingConditions).toEqual([c]);
      expect(v.status).toBe('BLOCKED');
    }
    const withFailure = all.map((x) => (x.condition === 'ROSTER_DRIFT' ? { ...x, outcome: 'FAILED' as const } : x));
    expect(attendanceResearchVerdict({ namedDevice: PHONE, sessions: withFailure, commit }).missingConditions).toEqual([]);
  });

  it('complete recorded evidence lifts the gate', () => {
    expect(attendanceResearchVerdict({ namedDevice: PHONE, sessions: all, commit }).status).toBe('EVIDENCE_COMPLETE');
  });
});
