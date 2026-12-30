import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const parentApi = vi.hoisted(() => ({ fetchStudentGradesCard: vi.fn() }));

vi.mock('@/lib/api/parent', () => ({
  fetchStudentGradesCard: parentApi.fetchStudentGradesCard,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ children, ...props }: any) => <div data-testid="progress" {...props}>{children}</div>
}));

import { StudentGradesCard } from '@/components/parents/StudentGradesCard';

const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('StudentGradesCard', () => {
  beforeEach(() => {
    parentApi.fetchStudentGradesCard.mockReset();
  });

  it('shows the loading card until the grades card resolves', () => {
    parentApi.fetchStudentGradesCard.mockReturnValue(new Promise(() => undefined));
    wrap(<StudentGradesCard studentId="id1" />);
    expect(screen.getByText('Loading grades...')).toBeInTheDocument();
    expect(parentApi.fetchStudentGradesCard).toHaveBeenCalledWith('id1');
  });

  it('shows the overall average and each subject score and grade', async () => {
    parentApi.fetchStudentGradesCard.mockResolvedValue({
      overallAverage: 72.46,
      subjects: [
        { name: 'Mathematics', score: 81, grade: 'A' },
        { name: 'Kiswahili', score: 64, grade: 'B-' },
      ],
    });
    wrap(<StudentGradesCard studentId="id1" />);

    expect(await screen.findByText('Mathematics')).toBeInTheDocument();
    expect(screen.getByText('72.5%')).toBeInTheDocument();
    expect(screen.getByText('81')).toBeInTheDocument();
    expect(screen.getByText('A')).toBeInTheDocument();
    expect(screen.getByText('Kiswahili')).toBeInTheDocument();
    expect(screen.getByText('B-')).toBeInTheDocument();
    expect(screen.queryByText('No grades recorded yet')).not.toBeInTheDocument();
  });

  it('shows the no-grades message when the student has no subjects yet', async () => {
    parentApi.fetchStudentGradesCard.mockResolvedValue({ overallAverage: 0, subjects: [] });
    wrap(<StudentGradesCard studentId="id1" />);
    expect(await screen.findByText('No grades recorded yet')).toBeInTheDocument();
    expect(screen.getByText('0.0%')).toBeInTheDocument();
  });

  it('does not fetch without a student id', () => {
    wrap(<StudentGradesCard studentId="" />);
    expect(parentApi.fetchStudentGradesCard).not.toHaveBeenCalled();
  });
});
