import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  SecurityManualProcedurePanel,
} from './SecurityManualProcedurePanel';
import { containsSecurityCompletionClaim, SECURITY_MANUAL_PROCEDURE_COPY } from './SecurityManualProcedurePanel.helpers';

describe('SecurityManualProcedurePanel (FR-008, FR-009)', () => {
  it('FR-008: an outage shows only the manual procedure and no completion language', () => {
    const { container } = render(
      <SecurityManualProcedurePanel connectivity={false} backendReachable />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      SECURITY_MANUAL_PROCEDURE_COPY.manualProcedure,
    );
    expect(containsSecurityCompletionClaim(container.textContent ?? '')).toBe(false);
  });

  it('FR-008: a school procedure text that claims completion is never displayed', () => {
    const { container } = render(
      <SecurityManualProcedurePanel
        connectivity
        backendReachable={false}
        approvedProcedure="All clear - evacuation complete"
      />,
    );
    expect(container.textContent).not.toMatch(/all clear/i);
  });

  it('FR-009: the panel states that BrightPath replaces no physical procedure', () => {
    render(<SecurityManualProcedurePanel connectivity backendReachable />);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(
      screen.getByText(SECURITY_MANUAL_PROCEDURE_COPY.notAnEmergencyControl),
    ).toBeInTheDocument();
  });

  it('FR-008: the copy gate catches status, badge and notification claims', () => {
    for (const claim of ['All clear', 'Evacuation complete', 'Headcount done', 'Everyone accounted for']) {
      expect(containsSecurityCompletionClaim(claim)).toBe(true);
    }
    for (const copy of Object.values(SECURITY_MANUAL_PROCEDURE_COPY)) {
      expect(containsSecurityCompletionClaim(copy)).toBe(false);
    }
  });
});
