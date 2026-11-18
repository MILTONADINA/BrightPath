/**
 * Feature 40 FR-004 (BP-UX-ATTENDANCE-RESEARCH-001, OWNER-UX-001-Q2): the
 * first cohort runs attendance in the portal, online-only. A 50-learner
 * register is marked with always-visible 48 px controls and commits end to
 * end in ONE save action (one session write + one entries write carrying all
 * 50 learners). The bulk "mark all" shortcut stays absent (fail closed).
 *
 * This proves the code path only; the named-phone / constrained-network
 * measurement is release evidence outside this test (FR-003/FR-004).
 */
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderUx } from '@/components/ux/__tests__/ux-test-utils';
import {
  FR004_REGISTER_LEARNERS,
  fitsOneRegisterCommit,
  isAttendanceBulkMarkingApproved,
  REGISTER_SINGLE_COMMIT_MAX_ENTRIES,
} from '@/pages/attendance-bulk-mark';

const learners = Array.from({ length: FR004_REGISTER_LEARNERS }, (_, i) => ({
  student_id: `stu-${String(i + 1).padStart(2, '0')}`,
  students: { admission_number: `ADM-${i + 1}`, profiles: { full_name: `Learner ${i + 1}` } },
  class_sections: { name: 'Grade 4 East' },
}));

const createAttendanceSession = vi.fn();
const bulkUpsertAttendance = vi.fn();

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: ReactNode }) => <main id="main-content">{children}</main>,
}));
vi.mock('@/components/attendance/ConflictResolutionDialog', () => ({ ConflictResolutionDialog: () => null }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' }, isLoading: false }),
}));
vi.mock('@/hooks/useStableTenantDay', () => ({ useStableTenantDay: () => '2026-11-12' }));
vi.mock('@/hooks/useOffline', () => ({ useNetworkStatus: () => ({ isOnline: true }) }));
vi.mock('@/hooks/useEnrollments', () => ({
  useClassEnrollments: () => ({ data: learners, isLoading: false, error: null, refetch: vi.fn() }),
}));
vi.mock('@/hooks/useAttendance', () => ({
  useAttendance: () => ({
    attendanceRecords: [],
    createAttendanceSession,
    bulkUpsertAttendance,
    isMarking: false,
    isUpserting: false,
    isLoading: false,
    error: null,
    refetch: vi.fn(() => Promise.resolve()),
  }),
}));

import MarkAttendance from '@/pages/MarkAttendance';

function renderRegister() {
  return renderUx(
    <MemoryRouter initialEntries={['/attendance/mark/class-1']}>
      <Routes>
        <Route path="/attendance/mark/:classId" element={<MarkAttendance />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('FR-004 portal attendance register: 50 learners, one commit', () => {
  beforeEach(() => {
    createAttendanceSession.mockReset().mockResolvedValue({ id: 'session-1', updated_at: '2026-11-12T08:00:00Z' });
    bulkUpsertAttendance.mockReset().mockResolvedValue({ count: FR004_REGISTER_LEARNERS });
  });

  it('a 50-learner register fits one entries write (backend bound mirrored)', () => {
    expect(REGISTER_SINGLE_COMMIT_MAX_ENTRIES).toBe(500);
    expect(fitsOneRegisterCommit(FR004_REGISTER_LEARNERS)).toBe(true);
    expect(fitsOneRegisterCommit(0)).toBe(false);
    expect(fitsOneRegisterCommit(REGISTER_SINGLE_COMMIT_MAX_ENTRIES + 1)).toBe(false);
  });

  it('bulk "mark all" stays absent in the first profile (LB-07, fail closed)', () => {
    expect(isAttendanceBulkMarkingApproved()).toBe(false);
    renderRegister();
    expect(screen.queryByRole('button', { name: /unmarked learners/i })).toBeNull();
  });

  it('every learner row shows all four marks as visible buttons (no hover-only menu)', () => {
    renderRegister();
    for (const l of learners) {
      const name = l.students.profiles.full_name;
      const group = screen.getByRole('group', { name: `Attendance for ${name}` });
      expect(within(group).getAllByRole('button')).toHaveLength(4);
    }
    expect(document.querySelectorAll('[role="listbox"], [aria-haspopup="listbox"]')).toHaveLength(0);
  });

  it('marks 50 learners and commits the register in one save with all 50 entries', async () => {
    renderRegister();
    const save = screen.getByRole('button', { name: /save attendance/i });
    expect(save).toBeDisabled();

    for (const l of learners) {
      fireEvent.click(screen.getByRole('button', { name: `Present: ${l.students.profiles.full_name}` }));
    }
    expect(save).toBeEnabled();

    await act(async () => {
      fireEvent.click(save);
    });

    await waitFor(() => expect(bulkUpsertAttendance).toHaveBeenCalledTimes(1));
    expect(createAttendanceSession).toHaveBeenCalledTimes(1);
    const [entries, options] = bulkUpsertAttendance.mock.calls[0];
    expect(entries).toHaveLength(FR004_REGISTER_LEARNERS);
    expect(new Set(entries.map((e: { student_id: string }) => e.student_id)).size).toBe(FR004_REGISTER_LEARNERS);
    expect(entries.every((e: { status: string }) => e.status === 'present')).toBe(true);
    expect(options.idempotencyKey).toMatch(/:entries$/);

    await waitFor(() =>
      expect(document.querySelector('[data-ux-mutation-phase]')?.getAttribute('data-ux-mutation-phase')).toBe('confirmed'),
    );
  });
});
