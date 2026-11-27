/**
 * FR-005 (BP-UX-STATE-MODEL-001, AC BP-UX-STATE-MODEL-AC-001) on the
 * attendance session screen: a load failure renders as error with re-read,
 * never as an empty register; a read without the entries array is not proof
 * of an empty register; loading is never success-coloured.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import AttendanceSessionDetail from '../AttendanceSessionDetail';
import { platformError, renderAt } from './testHarness';

const fetchAttendanceSession = vi.fn();
vi.mock('@/lib/api/attendance', () => ({
  fetchAttendanceSession: (id: string) => fetchAttendanceSession(id),
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'teacher-1' }, getCurrentOrganizationId: () => 'org-1' }),
}));
vi.mock('@/lib/backend-api', () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useIsOperationAdmitted: () => false,
}));

const SESSION_ID = '33333333-3333-4333-8333-333333333333';
const renderPage = () =>
  renderAt(`/attendance/session/${SESSION_ID}`, '/attendance/session/:id', <AttendanceSessionDetail />);
const panel = () => screen.getByTestId('view-state-panel');

describe('FR-005 attendance session view state', () => {
  beforeEach(() => fetchAttendanceSession.mockReset());

  it('shows loading without a success tone while the read is in flight', async () => {
    let release: (value: unknown) => void = () => {};
    const pending = new Promise((resolve) => {
      release = resolve;
    });
    fetchAttendanceSession.mockReturnValue(pending);
    renderPage();
    const loading = screen.getByTestId('view-state-panel');
    expect(loading).toHaveAttribute('data-state', 'loading');
    expect(loading).not.toHaveAttribute('data-tone', 'success');
    release({
      id: SESSION_ID,
      date: '2026-11-12',
      session_type: null,
      created_at: '',
      attendance_records: [],
    });
    await screen.findByText('No marks recorded for this session');
  });

  it('renders a failed read as error with "Try again", never an empty register', async () => {
    fetchAttendanceSession.mockRejectedValueOnce(platformError('INTERNAL.SERVER.ERROR'));
    renderPage();
    await waitFor(() => expect(panel()).toHaveAttribute('data-state', 'error'));
    expect(screen.queryByText('No marks recorded for this session')).toBeNull();
    fetchAttendanceSession.mockResolvedValueOnce({ id: SESSION_ID, date: '2026-11-12', session_type: null, created_at: '', attendance_records: [{ status: 'present' }] });
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(panel()).toHaveAttribute('data-state', 'current'));
  });

  it('treats a session without an entries array as error, not empty', async () => {
    fetchAttendanceSession.mockResolvedValue({ id: SESSION_ID, date: '2026-11-12', session_type: null, created_at: '' });
    renderPage();
    await waitFor(() => expect(panel()).toHaveAttribute('data-state', 'error'));
    expect(screen.queryByText('No marks recorded for this session')).toBeNull();
  });

  it('shows the truthful empty state only for a complete empty register', async () => {
    fetchAttendanceSession.mockResolvedValue({ id: SESSION_ID, date: '2026-11-12', session_type: null, created_at: '', attendance_records: [] });
    renderPage();
    expect(await screen.findByText('No marks recorded for this session')).toBeInTheDocument();
  });
});
