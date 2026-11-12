/**
 * US-40.1: accessibility, responsiveness, theme and performance aids are
 * release criteria. A composed critical-journey fragment built from the shared
 * components passes axe and the static detectors; status is never colour-only;
 * charts have a table equivalent; dialogs return focus.
 */
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef, useState } from 'react';
import { describe, expect, it } from 'vitest';
import { auditDom, axeFindings, journeyVerdict } from '@/lib/ux/ux-a11y-audit';
import { runAxe } from '@/tests/setup/axe-helper';
import { ChartWithTable } from '../ChartWithTable';
import { EffectConfirmationDialog } from '../EffectConfirmationDialog';
import { ResponsiveDataTable } from '../ResponsiveDataTable';
import { StatusChip } from '../StatusChip';
import { previewFixture, renderUx } from './ux-test-utils';

function Journey() {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement | null>(null);
  return (
    <main>
      <h1>Class register</h1>
      <StatusChip tone="warning" label="2 learners not marked" />
      <ResponsiveDataTable
        caption="Grade 4 register"
        rows={[{ id: 'a', name: 'Amina', s: 'Present' }, { id: 'k', name: 'Kofi', s: 'Absent' }]}
        getRowId={(r) => r.id}
        getRowName={(r) => r.name}
        identifierLabel="Learner"
        columns={[{ key: 's', label: 'Status', render: (r) => <StatusChip tone={r.s === 'Present' ? 'success' : 'warning'} label={r.s} size="small" /> }]}
        rowActions={[{ label: 'Open', onClick: () => undefined }]}
        emptyMessage="No learners yet."
      />
      <ChartWithTable
        title="Attendance by week"
        summary="Week 2 was lowest at 88 percent."
        chart={<svg role="img" aria-label="Attendance by week" />}
        columns={[{ key: 'w', label: 'Week' }, { key: 'r', label: 'Percent', numeric: true }]}
        rows={[{ w: 'Week 1', r: 92 }, { w: 'Week 2', r: 88 }]}
        rowKey={(r) => String(r.w)}
      />
      <button ref={trigger} onClick={() => setOpen(true)}>
        Review payment
      </button>
      <EffectConfirmationDialog
        open={open}
        preview={previewFixture({ destructive_literal: null })}
        onClose={() => setOpen(false)}
        onCommit={async () => ({})}
        onReviewAgain={() => undefined}
        returnFocusRef={trigger}
      />
    </main>
  );
}

describe('BPA-UX-ACCESSIBILITY D3 US-40.1', () => {
  it('the composed journey has no critical or serious axe or detector finding', async () => {
    const { container } = renderUx(<Journey />);
    const results = await runAxe(container);
    const report = {
      surface: 'web' as const,
      journeyId: 'register',
      findings: [...axeFindings(results.violations), ...auditDom(container, 'register').findings],
    };
    expect(journeyVerdict(report).blocking).toEqual([]);
  });

  it('keyboard: the dialog traps focus and returns it to its trigger', async () => {
    const user = userEvent.setup();
    renderUx(<Journey />);
    const trigger = screen.getByRole('button', { name: 'Review payment' });
    trigger.focus();
    await user.keyboard('{Enter}');
    const dialog = await screen.findByRole('dialog');
    expect(dialog.contains(document.activeElement)).toBe(true);
    for (let i = 0; i < 6; i += 1) {
      await user.tab();
      expect(dialog.contains(document.activeElement)).toBe(true);
    }
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(trigger).toHaveFocus());
  });
});
