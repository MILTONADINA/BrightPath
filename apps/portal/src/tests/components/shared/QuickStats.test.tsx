import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { SvgIconComponent } from '@mui/icons-material';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn() };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: ({ ...props }: any) => <div data-testid="skeleton" {...props} />,
}));

import { QuickStats } from '@/components/shared/QuickStats';

const MockIcon = (() => <svg data-testid="mock-icon" />) as unknown as SvgIconComponent;

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const mockStats = [
  { label: 'Total Students', value: '250', icon: MockIcon },
  { label: 'Active Classes', value: '12', icon: MockIcon, trend: { value: 5, isPositive: true } },
  { label: 'Absent Today', value: '8', icon: MockIcon, trend: { value: 3, isPositive: false } },
];

describe('QuickStats', () => {
  it('renders stat cards', () => {
    wrap(<QuickStats stats={mockStats} />);
    const cards = screen.getAllByTestId('card');
    expect(cards.length).toBeGreaterThanOrEqual(mockStats.length);
  });

  it('renders stat labels', () => {
    wrap(<QuickStats stats={mockStats} />);
    expect(screen.getByText('Total Students')).toBeTruthy();
    expect(screen.getByText('Active Classes')).toBeTruthy();
    expect(screen.getByText('Absent Today')).toBeTruthy();
  });

  it('renders stat values', () => {
    wrap(<QuickStats stats={mockStats} />);
    expect(screen.getByText('250')).toBeTruthy();
    expect(screen.getByText('12')).toBeTruthy();
    expect(screen.getByText('8')).toBeTruthy();
  });

  it('renders trend value when provided', () => {
    wrap(<QuickStats stats={mockStats} />);
    expect(screen.getByText('+5%')).toBeTruthy();
  });

  it('renders negative trend without + sign', () => {
    wrap(<QuickStats stats={mockStats} />);
    expect(screen.getByText('3%')).toBeTruthy();
  });

  it('does not render trend when not provided', () => {
    wrap(<QuickStats stats={[{ label: 'L', value: '0', icon: MockIcon }]} />);
    expect(screen.queryByText('%')).toBeNull();
  });

  it('renders icons for each stat', () => {
    wrap(<QuickStats stats={mockStats} />);
    const icons = screen.getAllByTestId('mock-icon');
    expect(icons.length).toBe(mockStats.length);
  });

  it('renders skeleton when isLoading is true', () => {
    wrap(<QuickStats stats={mockStats} isLoading />);
    const skeletons = screen.getAllByTestId('skeleton');
    expect(skeletons.length).toBeGreaterThan(0);
  });

  it('renders 4 skeleton cards when isLoading', () => {
    wrap(<QuickStats stats={mockStats} isLoading />);
    const cards = screen.getAllByTestId('card');
    expect(cards).toHaveLength(4);
  });

  it('does not show stat data when isLoading', () => {
    wrap(<QuickStats stats={mockStats} isLoading />);
    expect(screen.queryByText('Total Students')).toBeNull();
  });

  it('renders numeric stat values', () => {
    const numericStats = [{ label: 'Count', value: 42, icon: MockIcon }];
    wrap(<QuickStats stats={numericStats} />);
    expect(screen.getByText('42')).toBeTruthy();
  });

  it('renders empty grid when no stats', () => {
    const { container } = wrap(<QuickStats stats={[]} />);
    expect(container.firstChild).toBeTruthy();
  });
});
