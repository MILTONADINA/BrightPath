import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

import { GradeEntryProgressCard } from '@/pages/teacher/GradeEntryProgressCard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('GradeEntryProgressCard', () => {
  it('shows partial progress as entered/total and the assessment type', () => {
    const { getByText, getAllByTestId, queryByText } = wrap(
      <GradeEntryProgressCard totalStudents={30} enteredCount={12} assessmentType="CAT 1" />
    );
    expect(getByText('30 students')).toBeInTheDocument();
    expect(getAllByTestId('badge').map((b) => b.textContent)).toEqual(['12/30 entered', 'CAT 1']);
    expect(queryByText('Complete')).toBeNull();
  });

  it('shows Complete instead of a count once every student has a grade', () => {
    const { getAllByTestId, queryByText } = wrap(
      <GradeEntryProgressCard totalStudents={30} enteredCount={30} assessmentType="Final Exam" />
    );
    expect(getAllByTestId('badge')[0]).toHaveTextContent(/^Complete$/);
    expect(queryByText('30/30 entered')).toBeNull();
  });
});
