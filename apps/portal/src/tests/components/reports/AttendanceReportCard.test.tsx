import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({
  profile: { id: 'u1', tenant_id: 't1', school_id: 'school-1' } as { id: string; tenant_id: string; school_id?: string },
  get: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: h.profile }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: h.get } }));
vi.mock('@/lib/excel-utils', () => ({ exportToExcel: vi.fn() }));

import { AttendanceReportCard } from '@/components/reports/AttendanceReportCard';

const wrap = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><AttendanceReportCard /></QueryClientProvider>);
};

describe('AttendanceReportCard', () => {
  beforeEach(() => {
    h.profile = { id: 'u1', tenant_id: 't1', school_id: 'school-1' };
    h.get.mockReset();
  });

  it('requests class sections for the profile school and shows the verified-empty message when none exist', async () => {
    h.get.mockResolvedValue({ data: [] });
    wrap();
    expect(screen.getByText('Attendance Reports')).toBeInTheDocument();
    expect(await screen.findByText('No class sections are available for attendance reports.')).toBeInTheDocument();
    expect(h.get).toHaveBeenCalledWith('/exams/completeness/class-sections', { params: { school_id: 'school-1' } });
    expect(screen.queryByRole('button', { name: /Export Report/ })).not.toBeInTheDocument();
  });

  it('shows "Class sections unavailable" instead of an empty selector when the class read fails', async () => {
    h.get.mockRejectedValue(new Error('denied'));
    wrap();
    expect(await screen.findByText('Class sections unavailable')).toBeInTheDocument();
    expect(screen.queryByText('No class sections are available for attendance reports.')).not.toBeInTheDocument();
  });

  it('does not request class sections when the profile has no school', () => {
    h.profile = { id: 'u1', tenant_id: 't1' };
    wrap();
    expect(screen.getByText('Start Date')).toBeInTheDocument();
    expect(h.get).not.toHaveBeenCalled();
  });
});
