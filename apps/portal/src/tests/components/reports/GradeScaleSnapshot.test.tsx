import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', school_id: 's1', full_name: 'Test User' } }) }));

const api = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: api.get },
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: ({ children, ...props }: any) => <div data-testid="skeleton" {...props}>{children}</div>
}));

import { GradeScaleSnapshot } from '@/components/reports/GradeScaleSnapshot';

const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const scale = [
  { grade: 'A', min_score: '80', max_score: '100', points: '12', description: 'Excellent' },
  { grade: 'B', min_score: 65, max_score: 79, points: 9 },
];

describe('GradeScaleSnapshot', () => {
  beforeEach(() => {
    api.get.mockReset();
  });

  it('fetches the tenant/school grading scale and lists each band with its range and points', async () => {
    api.get.mockResolvedValue({ data: scale });
    wrap(<GradeScaleSnapshot termId="id1" />);

    expect(await screen.findByText('Excellent')).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/grading/scale', { params: { tenant_id: 't1', school_id: 's1' } });
    expect(screen.getByText("This grading scale snapshot is used for this term's report cards")).toBeInTheDocument();
    expect(screen.getByText('80% - 100%')).toBeInTheDocument();
    expect(screen.getByText('12 points')).toBeInTheDocument();
    expect(screen.getByText('65% - 79%')).toBeInTheDocument();
    expect(screen.getByText('9 points')).toBeInTheDocument();
  });

  it('renders the compact report variant when showInReport is set', async () => {
    api.get.mockResolvedValue({ data: scale });
    wrap(<GradeScaleSnapshot termId="id1" showInReport />);

    expect(await screen.findByText('Grading Scale')).toBeInTheDocument();
    expect(screen.getByText('80-100% (12 pts) - Excellent')).toBeInTheDocument();
    expect(screen.queryByText('Current Grading Scale')).not.toBeInTheDocument();
  });

  it('tells the user to configure a scale when the school has none', async () => {
    api.get.mockResolvedValue({ data: [] });
    wrap(<GradeScaleSnapshot termId="id1" />);

    expect(
      await screen.findByText('No grading scale configured. Please set up a grading scale in settings.'),
    ).toBeInTheDocument();
  });
});
