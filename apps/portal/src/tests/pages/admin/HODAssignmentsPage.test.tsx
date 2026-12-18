import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';

const h = vi.hoisted(() => ({
  state: { data: [] as unknown[], isLoading: false, error: null as Error | null },
}));

vi.mock('@/hooks/useHODAssignment', () => ({ useHODAssignments: () => h.state }));
vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, message }: { title: string; message: string }) => <div role="alert">{title}: {message}</div>,
}));
vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}));

import HODAssignmentsPage from '@/pages/admin/HODAssignmentsPage';

describe('HODAssignmentsPage', () => {
  beforeEach(() => {
    h.state = { data: [], isLoading: false, error: null };
  });

  it('shows only a progress indicator while assignments load', () => {
    h.state = { data: [], isLoading: true, error: null };
    render(<HODAssignmentsPage />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'HOD Assignments' })).toBeNull();
  });

  it('shows the error state instead of zero assignments when the read fails', () => {
    h.state = { data: [], isLoading: false, error: new Error('offline') };
    render(<HODAssignmentsPage />);
    expect(screen.getByRole('alert')).toHaveTextContent('Failed to load: Please try again or contact support.');
    expect(screen.queryByText('No HOD assignments')).toBeNull();
  });

  it('shows the "No HOD assignments" empty state', () => {
    render(<HODAssignmentsPage />);
    expect(screen.getByRole('heading', { name: 'HOD Assignments' })).toBeInTheDocument();
    expect(screen.getByText('No HOD assignments')).toBeInTheDocument();
    expect(screen.getByText('0 records')).toBeInTheDocument();
  });

  it('lists each assignment with department, HOD and Active/Ended status', () => {
    h.state = {
      data: [
        { id: 'a1', department_name: 'Sciences', staff_name: 'Grace Achieng', start_date: '2026-01-05', is_active: true },
        { id: 'a2', department_name: 'Languages', staff_name: 'Peter Otieno', is_active: false },
      ],
      isLoading: false,
      error: null,
    };
    render(<HODAssignmentsPage />);
    expect(screen.getByText('2 records')).toBeInTheDocument();
    const active = screen.getByText('Grace Achieng').closest('tr') as HTMLElement;
    expect(within(active).getByText('Sciences')).toBeInTheDocument();
    expect(within(active).getByText('Active')).toBeInTheDocument();
    expect(active).toHaveTextContent('Jan 5, 2026');
    const ended = screen.getByText('Peter Otieno').closest('tr') as HTMLElement;
    expect(within(ended).getByText('Ended')).toBeInTheDocument();
    expect(within(ended).getByText('-')).toBeInTheDocument();
    expect(screen.queryByText('No HOD assignments')).toBeNull();
  });
});
