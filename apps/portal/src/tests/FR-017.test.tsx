/**
 * Feature 40 FR-017 (BP-UX-RESPONSIVE-LAYOUT-001) on the attendance register:
 * at 360 / 768 / 1280 px and 100 / 200 percent text the data stays reachable
 * (one layout, every column rendered, sideways scroll only inside a labelled
 * focusable region with a sticky identifier column), no action is hover-only
 * and every control is at least 48 x 48 CSS px. The PWA exposes no journey
 * subset in the first profile.
 */
import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderUx } from '@/components/ux/__tests__/ux-test-utils';
import { findHoverOnlyActions, findGestureOnlyActions } from '@/lib/ux/ux-a11y-audit';
import {
  manifestJourneyEntryPoints,
  UX_APPROVED_WIDTHS,
  UX_PWA_JOURNEY_SUBSET_FIRST_PROFILE,
  UX_TEXT_SCALES,
} from '@/lib/ux/ux-layout';
import { AttendanceTable, type Enrollment } from '@/pages/MarkAttendanceTable';
import manifest from '../../public/manifest.json';

const enrollments: Enrollment[] = Array.from({ length: 50 }, (_, i) => ({
  student_id: `stu-${i + 1}`,
  students: {
    admission_number: `ADM-${i + 1}`,
    profiles: { full_name: i === 0 ? `Nomvula ${'Thandiwe '.repeat(14)}Dlamini` : `Learner ${i + 1}` },
  },
}));

function setViewport(width: number, textScale: number) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  document.documentElement.style.fontSize = `${textScale * 100}%`;
  window.dispatchEvent(new Event('resize'));
}

function renderRegister() {
  return renderUx(
    <AttendanceTable enrollments={enrollments} attendance={{}} onStatusChange={vi.fn()} onRemarksChange={vi.fn()} />,
  );
}

afterEach(() => {
  document.documentElement.style.fontSize = '';
});

describe('FR-017 register layout at every approved width and text scale', () => {
  for (const width of UX_APPROVED_WIDTHS) {
    for (const scale of UX_TEXT_SCALES) {
      it(`keeps every learner and column reachable at ${width}px and ${scale * 100}% text`, () => {
        setViewport(width, scale);
        const { container } = renderRegister();
        for (const header of ['Learner', 'Admission No.', 'Current mark', 'Mark', 'Remarks']) {
          expect(screen.getByRole('columnheader', { name: header })).toBeTruthy();
        }
        expect(container.querySelectorAll('tbody tr')).toHaveLength(50);
        // One layout only: no duplicate desktop/mobile copy hidden by a breakpoint.
        expect(screen.getAllByRole('group', { name: /^Attendance for / })).toHaveLength(50);
        for (const el of Array.from(container.querySelectorAll('*'))) {
          expect(getComputedStyle(el).display).not.toBe('none');
        }
        const region = container.querySelector('[data-ux-table-scroll]') as HTMLElement;
        expect(region.getAttribute('tabindex')).toBe('0');
        expect(region.getAttribute('aria-label')).toMatch(/scrolls sideways/);
        expect(findHoverOnlyActions(container)).toEqual([]);
        expect(findGestureOnlyActions(container)).toEqual([]);
      });
    }
  }

  it('keeps the identifier column sticky and the full long name in the accessibility tree', () => {
    const { container } = renderRegister();
    const first = container.querySelector('tbody tr th[data-ux-identifier]') as HTMLElement;
    expect(getComputedStyle(first).position).toBe('sticky');
    expect(first.textContent).toContain(enrollments[0].students!.profiles!.full_name!);
  });

  it('every register control is at least 48 x 48 CSS px', () => {
    const { container } = renderRegister();
    const row = container.querySelector('tbody tr') as HTMLElement;
    for (const button of within(row).getAllByRole('button')) {
      const s = getComputedStyle(button);
      expect(parseFloat(s.minHeight)).toBeGreaterThanOrEqual(48);
      expect(parseFloat(s.minWidth)).toBeGreaterThanOrEqual(48);
    }
    const remarks = within(row).getByRole('textbox');
    expect(parseFloat(getComputedStyle(remarks.closest('.MuiInputBase-root') as HTMLElement).minHeight)).toBeGreaterThanOrEqual(48);
  });
});

describe('FR-017 PWA journey subset is empty in the first profile', () => {
  it('declares no PWA journey and the manifest exposes no journey entry point', () => {
    expect(UX_PWA_JOURNEY_SUBSET_FIRST_PROFILE).toEqual([]);
    expect(manifestJourneyEntryPoints(manifest as Record<string, unknown>)).toEqual([]);
  });

  it('detects a manifest that would expose a journey', () => {
    expect(manifestJourneyEntryPoints({ shortcuts: [{ name: 'Mark attendance', url: '/attendance' }] })).toEqual(['shortcuts']);
  });
});
