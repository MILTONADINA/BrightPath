/**
 * FR-002 (BP-UX-ACCESSIBILITY-001, BP-GLOBAL-AC-008): web meets WCAG 2.2 AA
 * semantics (status never colour-only, 48 px targets, named controls) and web
 * and native results are reported separately.
 */
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { surfaceSummaries, UX_MIN_TARGET_PX, type UxSurfaceReport } from '@/lib/ux/ux-a11y-audit';
import { OutcomeUnknownStatus } from '../OutcomeUnknownStatus';
import { PendingMutationStatus } from '../PendingMutationStatus';
import { StatusChip } from '../StatusChip';
import { renderUx } from './ux-test-utils';

describe('BPA-UX-ACCESSIBILITY D3 FR-002', () => {
  it('a status chip always carries an icon and a text label', () => {
    for (const tone of ['success', 'warning', 'error', 'info', 'pending', 'neutral'] as const) {
      const { container, unmount } = renderUx(<StatusChip tone={tone} label={`State ${tone}`} />);
      const chip = container.querySelector('[data-ux-status]')!;
      expect(chip.getAttribute('data-ux-status')).toBe(tone);
      expect(chip.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
      expect(chip.textContent).toContain(`State ${tone}`);
      unmount();
    }
  });

  it('refuses a colour-only status chip', () => {
    expect(() => renderUx(<StatusChip tone="error" label="   " />)).toThrow(/colour-only/);
  });

  it('interactive recovery controls declare the 48 px minimum target', async () => {
    expect(UX_MIN_TARGET_PX).toBe(48);
    renderUx(<OutcomeUnknownStatus reference="PAY-1" onCheckStatus={async () => 'STILL_UNKNOWN'} />);
    expect(screen.getByRole('button', { name: 'Check status' })).toHaveStyle({ minHeight: '48px', minWidth: '48px' });
  });

  it('the pending status check-status control is named and sized', () => {
    renderUx(<PendingMutationStatus phase="unknown" reference="REF-9" onCheckStatus={() => undefined} />);
    expect(screen.getByRole('button', { name: 'Check status' })).toHaveStyle({ minHeight: '48px' });
  });

  it('web and native are reported separately; a missing native run is NOT_RUN, never PASS', () => {
    const web: UxSurfaceReport = { surface: 'web', journeyId: 'attendance', findings: [] };
    expect(surfaceSummaries([web])).toEqual({ web: 'PASS', native: 'NOT_RUN' });
    const nativeBlocked: UxSurfaceReport = {
      surface: 'native',
      journeyId: 'attendance',
      findings: [{ defect: 'UNDERSIZED_TARGET', severity: 'serious', selector: 'x', detail: '40 dp' }],
    };
    expect(surfaceSummaries([web, nativeBlocked])).toEqual({ web: 'PASS', native: 'BLOCKED' });
  });
});
