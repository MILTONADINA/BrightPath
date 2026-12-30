import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/tvet/TradeList', () => ({
  TradeList: ({ children, ...props }: any) => <div data-testid="tradelist" {...props}>{children}</div>
}));

vi.mock('@/components/tvet/PartnerList', () => ({
  PartnerList: ({ children, ...props }: any) => <div data-testid="partnerlist" {...props}>{children}</div>
}));

const hookState = {
  units: [] as any[],
  assessments: [] as any[],
  attachments: [] as any[],
};

vi.mock('@/hooks/useTvet', () => ({
  useCompetencyUnits: () => ({ data: hookState.units, isLoading: false, error: null }),
  useCompetencyAssessments: () => ({ data: hookState.assessments, isLoading: false, error: null }),
  useIndustryAttachments: () => ({ data: hookState.attachments, isLoading: false, error: null }),
}));

import TVETDashboard from '@/pages/tvet/TVETDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('TVETDashboard', () => {
  it('shows the TVET Dashboard header and the no-assessments empty state when every hook returns nothing', () => {
    const { getByTestId, getByText, queryByTestId } = wrap(<TVETDashboard />);
    expect(getByTestId('pageheader')).toHaveAttribute('title', 'TVET Dashboard');
    expect(getByText('No assessments recorded yet')).toBeInTheDocument();
    expect(queryByTestId('errorstate')).toBeNull();
  });

  it('resolves the unit name from the raw competency_units.unit_title (not the absent .title)', () => {
    hookState.assessments = [
      {
        id: 'a1',
        overall_result: 'competent',
        competency_units: { unit_title: 'Welding Fundamentals' },
        students: { first_name: 'Ada', last_name: 'Obi' },
      },
    ];
    const { getByText, queryByText } = wrap(<TVETDashboard />);
    expect(getByText('Welding Fundamentals')).toBeTruthy();
    expect(queryByText('Unknown Unit')).toBeNull();
    hookState.assessments = [];
  });

  it("counts attachments with status 'ongoing' as active placements", () => {
    hookState.attachments = [
      { id: 'at1', status: 'ongoing' },
      { id: 'at2', status: 'ongoing' },
      { id: 'at3', status: 'pending' },
    ];
    const { getByText } = wrap(<TVETDashboard />);
    // Active count = 2 ongoing; caption reports the single pending as well.
    expect(getByText('2')).toBeTruthy();
    expect(getByText('Active placements (1 pending)')).toBeTruthy();
    hookState.attachments = [];
  });
});
