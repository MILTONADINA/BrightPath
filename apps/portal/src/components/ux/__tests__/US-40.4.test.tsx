/**
 * US-40.4: design approval, usability research and production outcomes are
 * separate evidence. A journey with an approved wireflow but no locale, state,
 * accessibility, recovery or representative-task evidence cannot claim
 * completion; an emulated register commit is not the named-phone measurement;
 * a component test is not a production outcome.
 */
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  attendanceResearchVerdict,
  outcomeClaimVerdict,
  releaseGateVerdict,
  type UxEvidenceRecord,
} from '@/lib/ux/ux-evidence-gates';
import { UxAttendanceResearchStatus, UxOutcomeClaimStatus, UxReleaseGateStatus } from '../UxEvidenceGateStatus';
import { hex, renderUx } from './ux-test-utils';

const J = 'attendance-register';
const wireflow: UxEvidenceRecord = { journeyId: J, kind: 'WIREFLOW_REVIEW', artifactDigest: hex(1), result: 'PASS', recordedAt: '2026-11-12T00:00:00Z' };
const componentGreen: UxEvidenceRecord = {
  journeyId: J,
  kind: 'COMPONENT_TEST',
  facet: 'ACCESSIBILITY',
  artifactDigest: hex(2),
  result: 'PASS',
  environment: 'staging',
  deployedArtifactDigest: 'a'.repeat(64),
  recordedAt: '2026-11-12T00:00:00Z',
};

describe('BPA-UX-ACCESSIBILITY D3 US-40.4', () => {
  it('an approved wireflow plus green component tests cannot close the journey', () => {
    const v = releaseGateVerdict(J, [wireflow, componentGreen]);
    expect(v.implementationAuthorized).toBe(true);
    expect(v.completion).toBe('BLOCKED');
    renderUx(<UxReleaseGateStatus verdict={v} />);
    expect(screen.getByText('Blocked')).toBeInTheDocument();
    expect(screen.getByTestId('ux-gate-ignored')).toHaveTextContent('Component test: Not evidence');
  });

  it('the same green component test supports no production outcome claim', () => {
    const v = outcomeClaimVerdict(J, { environment: 'staging', deployedArtifactDigest: 'a'.repeat(64) }, [componentGreen]);
    expect(v.status).toBe('NOT_SUPPORTED');
    renderUx(<UxOutcomeClaimStatus verdict={v} />);
    expect(screen.getByRole('status')).toHaveTextContent('Not supported');
  });

  it('an emulated 50-learner commit is not the named-phone measurement', () => {
    const v = attendanceResearchVerdict({
      namedDevice: null,
      sessions: [],
      commit: { kind: 'EMULATED_RUN', device: 'emulated', network: 'CONSTRAINED', learners: 50, completed: true, artifactDigest: hex(3) },
    });
    expect(v.status).toBe('BLOCKED');
    expect(v.commitMeasured).toBe(false);
    renderUx(<UxAttendanceResearchStatus verdict={v} />);
    expect(screen.getByTestId('ux-gate-missing')).toHaveTextContent('Named low-end Android phone');
    expect(screen.getByTestId('ux-gate-ignored')).toHaveTextContent('Emulation is not a session');
  });
});
