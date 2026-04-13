import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="card-description" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/avatar', () => ({
  Avatar: ({ children, ...props }: any) => <div data-testid="avatar" {...props}>{children}</div>,
  AvatarFallback: ({ children, ...props }: any) => <div data-testid="avatar-fallback" {...props}>{children}</div>,
  AvatarImage: ({ ...props }: any) => <img data-testid="avatar-image" {...props} />,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>,
}));

vi.mock('@/types/analytics', () => ({}));

import { StudentRankingCard } from '@/components/analytics/StudentRankingCard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockRankings = [
  { id: '1', name: 'Alice Osei', rank: 1, score: 95.5, avatarUrl: '' },
  { id: '2', name: 'Bob Kamau', rank: 2, score: 90.2, avatarUrl: '' },
  { id: '3', name: 'Chidi Nwosu', rank: 3, score: 88.7, avatarUrl: '' },
];

describe('StudentRankingCard', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<StudentRankingCard rankings={mockRankings} />);
    expect(container).toBeTruthy();
  });

  it('shows default title when not provided', () => {
    const { getByText } = wrap(<StudentRankingCard rankings={mockRankings} />);
    expect(getByText('Top Performers')).toBeTruthy();
  });

  it('shows custom title when provided', () => {
    const { getByText } = wrap(<StudentRankingCard rankings={mockRankings} title="Class Leaders" />);
    expect(getByText('Class Leaders')).toBeTruthy();
  });

  it('shows custom description when provided', () => {
    const { getByText } = wrap(<StudentRankingCard rankings={mockRankings} description="Best students this semester" />);
    expect(getByText('Best students this semester')).toBeTruthy();
  });

  it('shows empty state when rankings are empty', () => {
    const { getByText } = wrap(<StudentRankingCard rankings={[]} />);
    expect(getByText(/no rankings available/i)).toBeTruthy();
  });

  it('renders student names', () => {
    const { getByText } = wrap(<StudentRankingCard rankings={mockRankings} />);
    expect(getByText('Alice Osei')).toBeTruthy();
    expect(getByText('Bob Kamau')).toBeTruthy();
  });

  it('renders student scores as percentages', () => {
    const { getByText } = wrap(<StudentRankingCard rankings={mockRankings} />);
    expect(getByText('95.5%')).toBeTruthy();
  });

  it('renders avatar initials for each student', () => {
    const { getAllByTestId } = wrap(<StudentRankingCard rankings={mockRankings} />);
    expect(getAllByTestId('avatar-fallback').length).toBe(3);
  });

  it('shows position ranks in text', () => {
    const { getByText } = wrap(<StudentRankingCard rankings={mockRankings} />);
    expect(getByText('Position #1')).toBeTruthy();
    expect(getByText('Position #2')).toBeTruthy();
  });
});
