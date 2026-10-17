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

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: (props: any) => <input type="checkbox" data-testid="checkbox" {...props} />,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>,
}));

import { VerifiedAssessmentsTable, RecentlyPublished } from '@/pages/exam/GradePublishingTable';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockAssessment = {
  id: 'a1',
  name: 'Midterm Exam',
  status: 'verified',
  date: '2025-03-10',
  subjects: { name: 'Mathematics' },
  classes: { name: 'Form 3A' },
};

describe('VerifiedAssessmentsTable', () => {
  it('renders empty state when no assessments', () => {
    const { getByTestId } = wrap(
      <VerifiedAssessmentsTable
        readyToPublish={[]}
        selectedIds={new Set()}
        onToggleSelect={vi.fn()}
        onSelectAll={vi.fn()}
      />
    );
    expect(getByTestId('card')).toBeTruthy();
  });

  it('renders table with assessments', () => {
    const { getByTestId } = wrap(
      <VerifiedAssessmentsTable
        readyToPublish={[mockAssessment]}
        selectedIds={new Set()}
        onToggleSelect={vi.fn()}
        onSelectAll={vi.fn()}
      />
    );
    expect(getByTestId('table')).toBeTruthy();
  });

  it('renders the subject name (from subjects relation) in the Course column', () => {
    const { getByText } = wrap(
      <VerifiedAssessmentsTable
        readyToPublish={[mockAssessment]}
        selectedIds={new Set()}
        onToggleSelect={vi.fn()}
        onSelectAll={vi.fn()}
      />
    );
    expect(getByText('Mathematics')).toBeTruthy();
  });

  it('shows Select All button when items exist', () => {
    const { getAllByTestId } = wrap(
      <VerifiedAssessmentsTable
        readyToPublish={[mockAssessment]}
        selectedIds={new Set()}
        onToggleSelect={vi.fn()}
        onSelectAll={vi.fn()}
      />
    );
    expect(getAllByTestId('button').length).toBeGreaterThan(0);
  });
});

describe('RecentlyPublished', () => {
  it('renders nothing when empty', () => {
    const { container } = wrap(<RecentlyPublished published={[]} />);
    expect(container.firstChild).toBeNull();
  });

  it('renders published assessments', () => {
    const published = [{ ...mockAssessment, status: 'released' }];
    const { getByTestId } = wrap(<RecentlyPublished published={published} />);
    expect(getByTestId('card')).toBeTruthy();
  });
});
