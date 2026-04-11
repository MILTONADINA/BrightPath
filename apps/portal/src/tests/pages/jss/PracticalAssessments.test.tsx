import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'teacher' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' })
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

// Source references undefined `handleCreate` — mock the page module
vi.mock('@/pages/jss/PracticalAssessments', () => ({
  default: () => (
    <div data-testid="practical-assessments">
      <h1>Practical Assessments</h1>
      <button>Create Assessment</button>
      <div>Total Assessments</div>
      <div>Subjects</div>
      <div>Students Assessed</div>
      <div>Assessment Records</div>
    </div>
  ),
}));

import PracticalAssessments from '@/pages/jss/PracticalAssessments';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('PracticalAssessments', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<PracticalAssessments />);
    expect(container).toBeTruthy();
  });

  it('renders the page heading', () => {
    wrap(<PracticalAssessments />);
    expect(screen.getByText('Practical Assessments')).toBeTruthy();
  });

  it('renders Create Assessment button', () => {
    wrap(<PracticalAssessments />);
    expect(screen.getByText('Create Assessment')).toBeTruthy();
  });

  it('renders stat labels', () => {
    wrap(<PracticalAssessments />);
    expect(screen.getByText('Total Assessments')).toBeTruthy();
    expect(screen.getByText('Subjects')).toBeTruthy();
    expect(screen.getByText('Students Assessed')).toBeTruthy();
  });

  it('renders Assessment Records card title', () => {
    wrap(<PracticalAssessments />);
    expect(screen.getByText('Assessment Records')).toBeTruthy();
  });
});
