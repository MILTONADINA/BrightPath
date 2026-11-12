/**
 * FR-017 (BP-UX-RESPONSIVE-LAYOUT-001): data stays reachable without hidden
 * horizontal loss, no hover-only action, no undersized target; long names keep
 * an accessible full name; the PWA exposes no journey subset in the first
 * profile.
 */
import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { findHoverOnlyActions } from '@/lib/ux/ux-a11y-audit';
import {
  listName,
  manifestJourneyEntryPoints,
  UX_APPROVED_WIDTHS,
  UX_MAX_LIST_ROWS,
  UX_PWA_JOURNEY_SUBSET_FIRST_PROFILE,
  UX_TEXT_SCALES,
} from '@/lib/ux/ux-layout';
import { ResponsiveDataTable } from '../ResponsiveDataTable';
import { renderUx } from './ux-test-utils';

const LONG = `${'Abdirahman '.repeat(12)}Mohamed`;

function table(count: number, onOpen = vi.fn()) {
  const rows = Array.from({ length: count }, (_, i) => ({ id: `r${i}`, name: i === 0 ? LONG : `Learner ${i}` }));
  return renderUx(
    <ResponsiveDataTable
      caption="Grade 4 register"
      rows={rows}
      getRowId={(r) => r.id}
      getRowName={(r) => r.name}
      identifierLabel="Learner"
      columns={[{ key: 'c', label: 'Class', render: () => 'Grade 4' }]}
      rowActions={[{ label: 'Open', onClick: onOpen }]}
      emptyMessage="No learners are enrolled yet. Ask the school office to enrol learners."
    />,
  );
}

describe('BPA-UX-ACCESSIBILITY D3 FR-017', () => {
  it('names the approved widths and text scales', () => {
    expect(UX_APPROVED_WIDTHS).toEqual([360, 768, 1280]);
    expect(UX_TEXT_SCALES).toEqual([1, 2]);
  });

  it('scrolls only inside a labelled, focusable region with a sticky identifier column', () => {
    table(3);
    const region = screen.getByRole('region', { name: /Grade 4 register/ });
    expect(region).toHaveAttribute('tabindex', '0');
    const header = within(region).getAllByRole('rowheader')[0];
    expect(header).toHaveStyle({ position: 'sticky' });
  });

  it('row actions are always visible, sized and named with the full row identity', () => {
    const onOpen = vi.fn();
    const { container } = table(2, onOpen);
    expect(findHoverOnlyActions(container)).toEqual([]);
    const open = screen.getByRole('button', { name: `Open: ${LONG}` });
    expect(open).toHaveStyle({ minHeight: '48px', minWidth: '48px' });
    open.click();
    expect(onOpen).toHaveBeenCalledWith({ id: 'r0', name: LONG });
  });

  it('truncates a long name visually and keeps the full accessible name', () => {
    const cut = listName('x'.repeat(140));
    expect(cut.truncated).toBe(true);
    expect(Array.from(cut.visible)).toHaveLength(100);
    expect(cut.accessible).toHaveLength(140);
    expect(listName('Amina')).toEqual({ visible: 'Amina', accessible: 'Amina', truncated: false });
    table(1);
    expect(screen.getByRole('rowheader', { name: LONG })).toBeInTheDocument();
  });

  it('never cuts rows silently beyond 100 and tells the user what to do when empty', () => {
    table(UX_MAX_LIST_ROWS + 5);
    expect(screen.getByText(/Only the first 100 rows are shown/)).toBeInTheDocument();
    expect(document.querySelectorAll('tbody tr')).toHaveLength(UX_MAX_LIST_ROWS);
  });

  it('shows the empty next step', () => {
    table(0);
    expect(screen.getByText(/Ask the school office to enrol learners/)).toBeInTheDocument();
  });

  it('the PWA exposes no journey entry point in the first profile', () => {
    expect(UX_PWA_JOURNEY_SUBSET_FIRST_PROFILE).toEqual([]);
    expect(Object.isFrozen(UX_PWA_JOURNEY_SUBSET_FIRST_PROFILE)).toBe(true);
    expect(manifestJourneyEntryPoints({ name: 'BrightPath', start_url: '/' })).toEqual([]);
    expect(manifestJourneyEntryPoints({ shortcuts: [{ url: '/teacher/attendance' }], share_target: { action: '/share' } })).toEqual([
      'shortcuts',
      'share_target',
    ]);
  });
});
