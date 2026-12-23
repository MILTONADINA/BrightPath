import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

const h = vi.hoisted(() => ({
  state: { resources: [] as unknown[], isLoading: false, error: null as Error | null },
}));

vi.mock('@/hooks/useSharedResources', () => ({ useSharedResources: () => h.state }));
vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, message }: { title: string; message: string }) => <div role="alert">{title}: {message}</div>,
}));
vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}));

import SharedResourcesDashboard from '@/pages/resources/SharedResourcesDashboard';

describe('SharedResourcesDashboard', () => {
  beforeEach(() => {
    h.state = { resources: [], isLoading: false, error: null };
  });

  it('shows only a progress indicator while resources load', () => {
    h.state = { resources: [], isLoading: true, error: null };
    render(<SharedResourcesDashboard />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Shared Resources' })).toBeNull();
  });

  it('shows the error state instead of zero resources when the read fails', () => {
    h.state = { resources: [], isLoading: false, error: new Error('offline') };
    render(<SharedResourcesDashboard />);
    expect(screen.getByRole('alert')).toHaveTextContent('Failed to load: Please try again or contact support.');
    expect(screen.queryByText('No resources')).toBeNull();
  });

  it('shows the "No resources" empty state with zero totals', () => {
    render(<SharedResourcesDashboard />);
    expect(screen.getByRole('heading', { name: 'Shared Resources' })).toBeInTheDocument();
    expect(screen.getByText('No resources')).toBeInTheDocument();
    expect(screen.getByText('0 resources')).toBeInTheDocument();
  });

  it('lists resources with totals for published items and summed downloads, and never invents a rating', () => {
    h.state = {
      resources: [
        { id: 'r1', title: 'Algebra notes', resource_type: 'course_material', description: 'Form 2', is_published: true, download_count: 1200, created_at: '2026-03-01T10:00:00Z' },
        { id: 'r2', title: 'Fire policy', resource_type: 'policy', is_published: false, download_count: 30, created_at: '2026-04-01T10:00:00Z' },
      ],
      isLoading: false,
      error: null,
    };
    render(<SharedResourcesDashboard />);
    expect(screen.getByText('2 resources')).toBeInTheDocument();
    expect(screen.getByText((1230).toLocaleString())).toBeInTheDocument();
    expect(screen.getByText('Unavailable')).toBeInTheDocument();
    const row = screen.getByText('Algebra notes').closest('tr') as HTMLElement;
    expect(row).toHaveTextContent('course_material');
    expect(row).toHaveTextContent('Form 2');
    expect(row).toHaveTextContent('1200');
    expect(screen.getByText('Fire policy').closest('tr')).toHaveTextContent('-');
    expect(screen.queryByText('No resources')).toBeNull();
  });
});
