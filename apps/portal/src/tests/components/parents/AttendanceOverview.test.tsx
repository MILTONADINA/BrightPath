import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';

const api = vi.hoisted(() => ({ fetchStudentAttendanceStats: vi.fn() }));
vi.mock('@/lib/api/parent', () => api);

import { AttendanceOverview } from '@/components/parents/AttendanceOverview';

const wrap = (ui: ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
};

describe('AttendanceOverview', () => {
  beforeEach(() => {
    api.fetchStudentAttendanceStats.mockReset();
  });

  it('shows the loading card while the student stats are fetched', () => {
    api.fetchStudentAttendanceStats.mockReturnValue(new Promise(() => {}));
    wrap(<AttendanceOverview studentId="stu-7" />);
    expect(screen.getByText('Loading attendance...')).toBeInTheDocument();
    expect(api.fetchStudentAttendanceStats).toHaveBeenCalledWith('stu-7');
  });

  it('renders the rate, day count and per-status totals for the student', async () => {
    api.fetchStudentAttendanceStats.mockResolvedValue({ present: 18, absent: 1, late: 1, total: 20, rate: 90 });
    wrap(<AttendanceOverview studentId="stu-7" />);
    expect(await screen.findByText('90%')).toBeInTheDocument();
    expect(screen.getByText('Attendance Overview')).toBeInTheDocument();
    expect(screen.getByText('18 out of 20 days')).toBeInTheDocument();
    expect(screen.getByText('Present').previousSibling).toHaveTextContent('18');
    expect(screen.getByText('Absent').previousSibling).toHaveTextContent('1');
    expect(screen.getByText('Late').previousSibling).toHaveTextContent('1');
  });

  it('does not fetch when no student id is given', () => {
    wrap(<AttendanceOverview studentId="" />);
    expect(api.fetchStudentAttendanceStats).not.toHaveBeenCalled();
  });
});
