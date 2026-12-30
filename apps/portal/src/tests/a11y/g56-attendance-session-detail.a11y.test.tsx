/**
 * G5.6 automated WCAG 2.2 AA checks: /attendance/session/:id.
 * States: loading, populated, empty, error, denied (revoked authority).
 * Keyboard reachability of the Back action and non-suppressed focus.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { lightTheme } from '@/theme/muiTheme';
import { expectFocusNotSuppressed, reachedByTab, wcagAxe } from './g56-helpers';

const fetchAttendanceSession = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/attendance', () => ({
  fetchAttendanceSession: (...args: unknown[]) => fetchAttendanceSession(...args),
}));

import AttendanceSessionDetail from '@/pages/attendance/AttendanceSessionDetail';

const SESSION = {
  id: 's-1',
  date: '2026-01-10',
  session_type: 'morning',
  class_sections: { id: 'c-1', name: 'Form 2 East' },
  profiles: { full_name: 'Grace Hopper' },
  attendance_records: [{ status: 'present' }, { status: 'absent' }, { status: 'late' }],
};

function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <ThemeProvider theme={lightTheme}>
      <CssBaseline />
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/attendance/session/s-1']}>
          <Routes>
            <Route path="/attendance/session/:id" element={<AttendanceSessionDetail />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </ThemeProvider>,
  );
}

describe('G5.6 attendance session detail', () => {
  beforeEach(() => vi.clearAllMocks());

  it('loading state has no violations', async () => {
    fetchAttendanceSession.mockReturnValue(new Promise(() => undefined));
    const { container } = mount();
    expect(await wcagAxe(container)).toHaveNoViolations();
  });

  it('populated state has no violations; Back is keyboard reachable with visible focus', async () => {
    fetchAttendanceSession.mockResolvedValue(SESSION);
    const { container } = mount();
    await screen.findByText('Form 2 East');
    expect(await wcagAxe(container)).toHaveNoViolations();
    const back = screen.getByRole('button', { name: 'Back' });
    expect(await reachedByTab(back)).toBe(true);
    expectFocusNotSuppressed(back);
  });

  it('empty state has no violations', async () => {
    fetchAttendanceSession.mockResolvedValue({ ...SESSION, attendance_records: [] });
    const { container } = mount();
    await screen.findByText('No marks recorded for this session');
    expect(await wcagAxe(container)).toHaveNoViolations();
  });

  it('error state has no violations and the re-read action is keyboard reachable', async () => {
    fetchAttendanceSession.mockRejectedValue(new Error('boom'));
    const { container } = mount();
    await screen.findByText('Could not load this information');
    expect(await wcagAxe(container)).toHaveNoViolations();
    expect(await reachedByTab(screen.getByRole('button', { name: /try again|retry|re-read/i }))).toBe(true);
  });

  it('denied (revoked authority) state has no violations', async () => {
    fetchAttendanceSession.mockRejectedValue({ response: { data: { code: 'AUTH.AUTHORITY.REVOKED' } } });
    const { container } = mount();
    await screen.findByTestId('view-state-panel');
    expect(await wcagAxe(container)).toHaveNoViolations();
  });
});
