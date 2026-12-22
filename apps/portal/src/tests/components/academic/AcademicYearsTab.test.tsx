import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import type { AcademicYear } from '@/hooks/useAcademicData';

const h = vi.hoisted(() => ({
  isAdmin: true,
  years: { data: undefined as AcademicYear[] | undefined, isLoading: false, error: null as Error | null },
  refetch: vi.fn(),
  yearsRead: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ hasRole: (r: string) => r === 'admin' && h.isAdmin }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/hooks/useAcademicData', () => ({
  useAcademicYears: () => {
    h.yearsRead();
    return { ...h.years, refetch: h.refetch };
  },
  useCreateAcademicYear: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateAcademicYear: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteAcademicYear: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: { title: string; retry?: () => void }) => <button onClick={retry}>{title}</button>,
}));

import { AcademicYearsTab } from '@/components/academic/AcademicYearsTab';

const year = (over: Partial<AcademicYear>): AcademicYear => ({
  id: 'y1',
  tenant_id: 't1',
  school_id: 's1',
  name: '2026/2027',
  start_date: '2026-01-05',
  end_date: '2026-11-27',
  is_current: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  ...over,
});

describe('AcademicYearsTab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.isAdmin = true;
    h.years = { data: [], isLoading: false, error: null };
  });

  it('refuses non-administrators without reading academic years', () => {
    h.isAdmin = false;
    render(<AcademicYearsTab />);
    expect(screen.getByRole('button', { name: 'Academic structure unavailable' })).toBeInTheDocument();
    expect(h.yearsRead).not.toHaveBeenCalled();
  });

  it('shows "Loading..." while academic years load', () => {
    h.years = { data: undefined, isLoading: true, error: null };
    render(<AcademicYearsTab />);
    expect(screen.getByText('Loading...')).toBeInTheDocument();
    expect(screen.queryByText('No Academic Years')).toBeNull();
  });

  it('shows a retryable error instead of an empty list when the read fails', () => {
    h.years = { data: undefined, isLoading: false, error: new Error('offline') };
    render(<AcademicYearsTab />);
    fireEvent.click(screen.getByRole('button', { name: 'Academic years unavailable' }));
    expect(h.refetch).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('No Academic Years')).toBeNull();
  });

  it('shows the "No Academic Years" empty state', () => {
    render(<AcademicYearsTab />);
    expect(screen.getByText('Academic Years')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'No Academic Years' })).toBeInTheDocument();
  });

  it('lists each year with its calendar dates and Current/Past status, with named edit/delete actions', () => {
    h.years = { data: [year({}), year({ id: 'y0', name: '2025/2026', start_date: '2025-01-06', end_date: '2025-11-28', is_current: false })], isLoading: false, error: null };
    render(<AcademicYearsTab />);
    const current = screen.getByText('2026/2027').closest('tr') as HTMLElement;
    expect(current).toHaveTextContent('Jan 5, 2026');
    expect(current).toHaveTextContent('Nov 27, 2026');
    expect(within(current).getByText('Current')).toBeInTheDocument();
    expect(within(screen.getByText('2025/2026').closest('tr') as HTMLElement).getByText('Past')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit 2026/2027' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete 2025/2026' })).toBeInTheDocument();
  });
});
