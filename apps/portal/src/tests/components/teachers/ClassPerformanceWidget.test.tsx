import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mocks = vi.hoisted(() => ({ fetchClassPerformanceData: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/lib/api/teacher', () => ({ fetchClassPerformanceData: mocks.fetchClassPerformanceData }));

import { ClassPerformanceWidget } from '@/components/teachers/ClassPerformanceWidget';

const renderWidget = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><ClassPerformanceWidget /></QueryClientProvider>);
};

describe('ClassPerformanceWidget', () => {
  beforeEach(() => mocks.fetchClassPerformanceData.mockReset());

  it('shows the loading card while performance data is fetched', async () => {
    let resolve: (v: unknown[]) => void = () => {};
    mocks.fetchClassPerformanceData.mockReturnValue(new Promise<unknown[]>((r) => { resolve = r; }));
    renderWidget();
    expect(screen.getByText('Loading performance...')).toBeInTheDocument();
    expect(mocks.fetchClassPerformanceData).toHaveBeenCalledTimes(1);
    resolve([]);
    expect(await screen.findByText('No performance data available')).toBeInTheDocument();
  });

  it('shows the no-data message when the teacher has no classes with results', async () => {
    mocks.fetchClassPerformanceData.mockResolvedValue([]);
    renderWidget();
    expect(await screen.findByText('No performance data available')).toBeInTheDocument();
  });

  it('lists each class with its student count, average and a progress bar', async () => {
    mocks.fetchClassPerformanceData.mockResolvedValue([
      { name: 'Grade 6 East', students: 32, average: 71, trend: 'up' },
      { name: 'Grade 6 West', students: 29, average: 58, trend: 'down' },
    ]);
    renderWidget();
    expect(await screen.findByText('Grade 6 East')).toBeInTheDocument();
    expect(screen.getByText('71%')).toBeInTheDocument();
    expect(screen.getByText('32')).toBeInTheDocument();
    expect(screen.getByText('Grade 6 West')).toBeInTheDocument();
    expect(screen.getByText('58%')).toBeInTheDocument();
    expect(screen.getAllByRole('progressbar')).toHaveLength(2);
  });
});
