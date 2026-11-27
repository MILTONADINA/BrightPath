import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const fetchAttendanceSession = vi.hoisted(() => vi.fn());

vi.mock('@/lib/api/attendance', () => ({
  fetchAttendanceSession: (...args: unknown[]) => fetchAttendanceSession(...args),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useParams: () => ({ id: 'session-older-than-recent-page' }),
  };
});

vi.mock('@/components/ui/button', () => ({
  Button: ({ children }: { children: React.ReactNode }) => <button>{children}</button>,
}));

import AttendanceSessionDetail from '@/pages/attendance/AttendanceSessionDetail';

function renderDetail() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <AttendanceSessionDetail />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('AttendanceSessionDetail', () => {
  beforeEach(() => vi.clearAllMocks());

  it('loads the requested session directly and renders its complete summary', async () => {
    fetchAttendanceSession.mockResolvedValue({
      id: 'session-older-than-recent-page',
      date: '2025-01-10',
      session_type: 'morning',
      created_at: '2025-01-10T08:00:00.000Z',
      class_sections: { id: 'class-1', name: 'Form 2 East' },
      profiles: { full_name: 'Grace Hopper' },
      attendance_records: [
        { status: 'present' },
        { status: 'absent' },
        { status: 'late' },
        { status: 'present' },
      ],
    });

    renderDetail();

    expect(await screen.findByText('Form 2 East')).toBeInTheDocument();
    expect(fetchAttendanceSession).toHaveBeenCalledWith('session-older-than-recent-page');
    expect(screen.getByText('50% attendance')).toBeInTheDocument();
    expect(screen.queryByText(/recent sessions/i)).not.toBeInTheDocument();
  });

  it('preserves backend authorization failures instead of presenting an empty list', async () => {
    fetchAttendanceSession.mockRejectedValue(new Error('Forbidden'));

    renderDetail();

    // Feature 41 FR-005/FR-006: an error state with re-read; message text is not rendered.
    expect(await screen.findByText('Could not load this information')).toBeInTheDocument();
    expect(screen.getByTestId('view-state-panel')).toHaveAttribute('data-state', 'error');
    expect(screen.queryByText(/Forbidden/)).not.toBeInTheDocument();
    expect(screen.queryByText(/recent sessions/i)).not.toBeInTheDocument();
  });
});
