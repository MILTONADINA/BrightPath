/**
 * FR-014 (BP-UX-OUTCOME-OBSERVATION-001): a production UX claim binds the
 * deployed artifact and observed recovery; a green component test never
 * claims user success; evidence supports only its own environment.
 */
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { outcomeClaimVerdict, UX_OUTCOME_REQUIREMENTS, type UxEvidenceRecord } from '@/lib/ux/ux-evidence-gates';
import { UxOutcomeClaimStatus } from '../UxEvidenceGateStatus';
import { hex, renderUx } from './ux-test-utils';

const J = 'attendance-register';
const A = 'a'.repeat(64);
const rec = (kind: UxEvidenceRecord['kind'], n: number, environment = 'staging', deployedArtifactDigest = A): UxEvidenceRecord => ({
  journeyId: J,
  kind,
  artifactDigest: hex(n),
  result: 'PASS',
  environment,
  deployedArtifactDigest,
  recordedAt: '2026-11-12T00:00:00Z',
});
const full = UX_OUTCOME_REQUIREMENTS.map((k, i) => rec(k, i + 1));

describe('BPA-UX-ACCESSIBILITY D3 FR-014', () => {
  it('a green component test alone cannot support a user-success claim', () => {
    const v = outcomeClaimVerdict(J, { environment: 'staging', deployedArtifactDigest: A }, [rec('COMPONENT_TEST', 9)]);
    expect(v.status).toBe('NOT_SUPPORTED');
    expect(v.missing).toEqual([...UX_OUTCOME_REQUIREMENTS]);
  });

  it('synthetic, signal, rollback rehearsal and observation window together support only their environment', () => {
    expect(outcomeClaimVerdict(J, { environment: 'staging', deployedArtifactDigest: A }, full).status).toBe('SUPPORTED');
    const prod = outcomeClaimVerdict(J, { environment: 'production', deployedArtifactDigest: A }, full);
    expect(prod.status).toBe('NOT_SUPPORTED');
    expect(prod.ignored.every((x) => x.reason === 'OTHER_ENVIRONMENT')).toBe(true);
  });

  it('the synthetic and the observation window must bind the claimed deployed artifact', () => {
    const v = outcomeClaimVerdict(J, { environment: 'staging', deployedArtifactDigest: 'b'.repeat(64) }, full);
    expect(v.missing).toEqual(['DEPLOYED_SYNTHETIC', 'OBSERVATION_WINDOW']);
    expect(outcomeClaimVerdict(J, { environment: 'staging', deployedArtifactDigest: 'not-a-digest' }, full).status).toBe('NOT_SUPPORTED');
  });

  it('every requirement is necessary', () => {
    expect(UX_OUTCOME_REQUIREMENTS.length).toBeGreaterThan(0);
    for (const k of UX_OUTCOME_REQUIREMENTS) {
      const v = outcomeClaimVerdict(J, { environment: 'staging', deployedArtifactDigest: A }, full.filter((r) => r.kind !== k));
      expect(v.missing).toEqual([k]);
    }
  });

  it('the viewer names the single environment a supported claim covers', () => {
    renderUx(<UxOutcomeClaimStatus verdict={outcomeClaimVerdict(J, { environment: 'staging', deployedArtifactDigest: A }, full)} />);
    expect(screen.getByRole('status')).toHaveTextContent('Supported for this environment only: staging');
  });
});
