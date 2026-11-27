/**
 * Feature 40 FR-004 (BP-UX-ATTENDANCE-RESEARCH-001, OWNER-UX-001-Q2): the
 * first cohort runs attendance in the portal, online-only. A 50-learner
 * register is marked with always-visible 48 px controls and commits end to
 * end in ONE configured-session commit carrying all 50 learners (feature 31
 * FR-017). The bulk "mark all" shortcut stays absent (fail closed).
 *
 * This proves the code path only; the named-phone / constrained-network
 * measurement is release evidence outside this test (FR-003/FR-004).
 */
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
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

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
const saved = vi.hoisted(() => vi.fn());

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: ReactNode }) => <main id="main-content">{children}</main>,
}));
vi.mock('@/components/attendance/ConflictResolutionDialog', () => ({ ConflictResolutionDialog: () => null }));
vi.mock('sonner', () => ({ toast: { success: saved, error: vi.fn(), info: vi.fn() } }));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' }, isLoading: false }),
}));
vi.mock('@/hooks/useStableTenantDay', () => ({ useStableTenantDay: () => '2026-11-12' }));
vi.mock('@/hooks/useOffline', () => ({ useNetworkStatus: () => ({ isOnline: true }) }));
vi.mock('@/hooks/useEnrollments', () => ({
  useClassEnrollments: () => ({ data: learners, isLoading: false, error: null, refetch: vi.fn() }),
}));

import MarkAttendance from '@/pages/MarkAttendance';

function renderRegister() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderUx(
    <QueryClientProvider client={client}><MemoryRouter initialEntries={['/attendance/mark/class-1']}>
      <Routes>
        <Route path="/attendance/mark/:classId" element={<MarkAttendance />} />
      </Routes>
    </MemoryRouter></QueryClientProvider>,
  );
}

describe('FR-004 portal attendance register: 50 learners, one commit', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
    saved.mockReset();
    api.get.mockImplementation((url: string) => {
      if (url === '/attendance/policies/current') return Promise.resolve({ data: {
        id: 'policy-1', configuration: { sessions: [{ id: 'morning' }], statuses: ['PRESENT', 'ABSENT', 'EXCUSED'] },
      } });
      if (url === '/attendance/configured-sessions/session-1/roster') return Promise.resolve({ data: {
        data: learners.map((learner) => ({ learner_id: learner.student_id, status: 'UNMARKED' })), meta: { hasMore: false, nextCursor: null },
      } });
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });
    api.post.mockImplementation((url: string) => {
      if (url === '/attendance/configured-sessions') return Promise.resolve({ data: {
        id: 'session-1', roster_version: 3, policy_version_id: 'policy-1',
      } });
      if (url === '/attendance/configured-sessions/session-1/commits') return Promise.resolve({ data: {
        status: 'committed', effect_id: 'effect-1', entry_count: FR004_REGISTER_LEARNERS,
      } });
      return Promise.reject(new Error(`Unexpected POST ${url}`));
    });
  });

  it('a 50-learner register fits one configured commit', () => {
    expect(REGISTER_SINGLE_COMMIT_MAX_ENTRIES).toBe(500);
    expect(fitsOneRegisterCommit(FR004_REGISTER_LEARNERS)).toBe(true);
    expect(fitsOneRegisterCommit(0)).toBe(false);
    expect(fitsOneRegisterCommit(REGISTER_SINGLE_COMMIT_MAX_ENTRIES + 1)).toBe(false);
  });

  it('bulk "mark all" stays absent in the first profile (LB-07, fail closed)', async () => {
    expect(isAttendanceBulkMarkingApproved()).toBe(false);
    renderRegister();
    await screen.findByRole('group', { name: 'Attendance for Learner 1' });
    expect(screen.queryByRole('button', { name: /unmarked learners/i })).toBeNull();
  });

  it('every learner row shows every policy-enabled mark as a visible button (no hover-only menu)', async () => {
    renderRegister();
    await screen.findByRole('group', { name: 'Attendance for Learner 1' });
    for (const l of learners) {
      const name = l.students.profiles.full_name;
      const group = screen.getByRole('group', { name: `Attendance for ${name}` });
      expect(within(group).getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual([
        `Not marked: ${name}`, `Present: ${name}`, `Absent: ${name}`, `Excused: ${name}`,
      ]);
    }
    expect(document.querySelectorAll('[role="listbox"], [aria-haspopup="listbox"]')).toHaveLength(0);
  });

  it('marks 50 learners and commits the register in one save with all 50 entries', async () => {
    renderRegister();
    const save = await screen.findByRole('button', { name: /save attendance/i });
    expect(save).toBeDisabled();

    for (const l of learners) {
      fireEvent.click(screen.getByLabelText(`Present: ${l.students.profiles.full_name}`));
    }
    expect(save).toBeEnabled();

    await act(async () => {
      fireEvent.click(save);
    });

    await waitFor(() => expect(saved).toHaveBeenCalledWith('Attendance saved'));
    expect(api.post.mock.calls.map(([url]) => url)).toEqual([
      '/attendance/configured-sessions', '/attendance/configured-sessions/session-1/commits',
    ]);
    const [, body, options] = api.post.mock.calls[1];
    expect(body.marks).toHaveLength(FR004_REGISTER_LEARNERS);
    expect(new Set(body.marks.map((e: { learner_id: string }) => e.learner_id)).size).toBe(FR004_REGISTER_LEARNERS);
    expect(body.marks.every((e: { status: string }) => e.status === 'PRESENT')).toBe(true);
    expect(body).toMatchObject({ base_roster_version: 3, policy_version_id: 'policy-1' });
    expect(body.intent_id).toMatch(/^[0-9a-f-]{36}$/);
    expect(options.headers['Idempotency-Key']).toBe(body.intent_id);
  });
});
