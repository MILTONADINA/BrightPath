/**
 * FR-005 (BP-UX-DESIGN-RELEASE-GATES-001): a reviewed wireflow may authorize
 * implementation but never closes release acceptance; missing locale, state,
 * accessibility, recovery or representative-task evidence blocks the claimed
 * journey completion.
 */
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { releaseGateVerdict, UX_COMPLETION_FACETS, type UxEvidenceRecord } from '@/lib/ux/ux-evidence-gates';
import { UxReleaseGateStatus } from '../UxEvidenceGateStatus';
import { hex, renderUx } from './ux-test-utils';

const J = 'attendance-register';
const rec = (kind: UxEvidenceRecord['kind'], facet: UxEvidenceRecord['facet'], n: number): UxEvidenceRecord => ({
  journeyId: J,
  kind,
  facet,
  artifactDigest: hex(n),
  result: 'PASS',
  recordedAt: '2026-11-12T00:00:00Z',
});
const wireflow = rec('WIREFLOW_REVIEW', undefined, 1);
const facets = UX_COMPLETION_FACETS.map((f, i) => rec('JOURNEY_RUN', f, 10 + i));

describe('BPA-UX-ACCESSIBILITY D3 FR-005', () => {
  it('a reviewed wireflow authorizes implementation and blocks completion', () => {
    const v = releaseGateVerdict(J, [wireflow]);
    expect(v.implementationAuthorized).toBe(true);
    expect(v.completion).toBe('BLOCKED');
    expect(v.missing).toEqual(['LOCALE', 'STATE', 'ACCESSIBILITY', 'RECOVERY', 'REPRESENTATIVE_TASK']);
  });

  it('a wireflow review labelled with every facet still cannot close completion', () => {
    const v = releaseGateVerdict(J, UX_COMPLETION_FACETS.map((f, i) => rec('WIREFLOW_REVIEW', f, 20 + i)));
    expect(v.completion).toBe('BLOCKED');
  });

  it('each missing facet blocks on its own', () => {
    expect(UX_COMPLETION_FACETS.length).toBeGreaterThan(0);
    for (const f of UX_COMPLETION_FACETS) {
      const v = releaseGateVerdict(J, [wireflow, ...facets.filter((r) => r.facet !== f)]);
      expect(v.missing).toEqual([f]);
    }
  });

  it('mockups, screenshots, component tests, developer and emulated runs are never evidence', () => {
    for (const kind of ['MOCKUP', 'SCREENSHOT', 'COMPONENT_TEST', 'DEVELOPER_RUN', 'EMULATED_RUN'] as const) {
      const v = releaseGateVerdict(J, [wireflow, ...UX_COMPLETION_FACETS.map((f, i) => rec(kind, f, 30 + i))]);
      expect(v.completion).toBe('BLOCKED');
      expect(v.ignored.every((x) => x.reason === 'NOT_EVIDENCE')).toBe(true);
    }
  });

  it('the viewer shows the block and never shows complete evidence as an approval', () => {
    const { unmount } = renderUx(<UxReleaseGateStatus verdict={releaseGateVerdict(J, [wireflow])} />);
    expect(screen.getByText('Blocked')).toBeInTheDocument();
    expect(screen.getByTestId('ux-gate-missing')).toHaveTextContent('Representative task');
    unmount();
    renderUx(<UxReleaseGateStatus verdict={releaseGateVerdict(J, [wireflow, ...facets])} />);
    expect(screen.getByText('Evidence complete (not an approval)')).toBeInTheDocument();
    expect(screen.queryByText(/\bapproved\b/i)).toBeNull();
  });
});
