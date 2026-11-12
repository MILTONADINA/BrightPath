/**
 * FR-004 (BP-UX-ATTENDANCE-RESEARCH-001, OWNER-UX-001-Q2): the first cohort
 * runs attendance in the online-only portal; if a 50-learner register commit
 * cannot complete end to end on the named phone over the constrained profile,
 * the attendance rows are withdrawn rather than shipped unmeasured.
 */
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  attendanceResearchVerdict,
  UX_ATTENDANCE_CONDITIONS,
  UX_ATTENDANCE_REGISTER_SIZE,
  UX_CONSTRAINED_NETWORK,
  type UxRegisterCommitMeasurement,
} from '@/lib/ux/ux-evidence-gates';
import { UxAttendanceResearchStatus } from '../UxEvidenceGateStatus';
import { hex, renderUx } from './ux-test-utils';

const PHONE = 'NAMED-PHONE';
const sessions = UX_ATTENDANCE_CONDITIONS.map((condition, i) => ({
  kind: 'USABILITY_SESSION' as const,
  participant: 'INDEPENDENT_TEACHER' as const,
  device: PHONE,
  network: 'CONSTRAINED' as const,
  condition,
  outcome: 'COMPLETED' as const,
  artifactDigest: hex(i + 1),
}));
const commit: UxRegisterCommitMeasurement = { kind: 'JOURNEY_RUN', device: PHONE, network: 'CONSTRAINED', learners: 50, completed: true, artifactDigest: hex(60) };

describe('BPA-UX-ACCESSIBILITY D3 FR-004', () => {
  it('the register size is 50 and the constrained profile is no better than Slow 4G', () => {
    expect(UX_ATTENDANCE_REGISTER_SIZE).toBe(50);
    expect(UX_CONSTRAINED_NETWORK.downloadKbps).toBeLessThanOrEqual(1600);
    expect(UX_CONSTRAINED_NETWORK.rttMs).toBeGreaterThanOrEqual(150);
  });

  it('a failed 50-learner commit on the named phone withdraws the attendance rows', () => {
    const v = attendanceResearchVerdict({ namedDevice: PHONE, sessions, commit: { ...commit, completed: false } });
    expect(v.status).toBe('WITHDRAW_ATTENDANCE_ROWS');
    renderUx(<UxAttendanceResearchStatus verdict={v} />);
    expect(screen.getByRole('status')).toHaveTextContent('Withdraw attendance rows');
  });

  it('an unmeasured, under-sized, unconstrained or emulated commit never ships the rows', () => {
    for (const c of [
      null,
      { ...commit, learners: 49 },
      { ...commit, network: 'UNCONSTRAINED' as const },
      { ...commit, kind: 'EMULATED_RUN' as const },
      { ...commit, device: 'OTHER' },
    ]) {
      const v = attendanceResearchVerdict({ namedDevice: PHONE, sessions, commit: c });
      expect(v.status).toBe('BLOCKED');
      expect(v.commitMeasured).toBe(false);
    }
  });

  it('a completed commit with full sessions lifts the gate, shown as not an approval', () => {
    const v = attendanceResearchVerdict({ namedDevice: PHONE, sessions, commit });
    expect(v.status).toBe('EVIDENCE_COMPLETE');
    renderUx(<UxAttendanceResearchStatus verdict={v} />);
    expect(screen.getByRole('status')).toHaveTextContent('Evidence complete (not an approval)');
  });
});
