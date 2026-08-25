import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const milestoneState = vi.hoisted(() => ({
  error: null as Error | null,
  data: null as Array<Record<string, unknown>> | null,
}));
const authState = vi.hoisted(() => ({ tenantId: 't1' as string | null }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: authState.tenantId ? { id: 'u1', tenant_id: authState.tenantId } : { id: 'u1', tenant_id: null },
    isLoading: false,
  }),
}));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/usePreprimary', () => ({
  useECDChildren: () => ({ data: [{ id: 'c1', first_name: 'Amara', last_name: 'Kwesi' }], error: null, refetch: vi.fn() }),
  useDevelopmentalMilestones: () => ({ data: milestoneState.data, isLoading: false, error: milestoneState.error, refetch: vi.fn() }),
  useChildMilestoneProgress: () => ({ data: [], error: null, refetch: vi.fn() }),
  useRecordMilestoneProgress: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/pages/preprimary/milestonesConfig', () => ({
  domainConfig: {
    physical: { label: 'Physical', bgColor: 'bg-blue-50', color: 'text-blue-600', icon: () => null },
  },
  statusConfig: {
    not_started: { label: 'Not Started', color: 'bg-gray-200', order: 0 },
  },
  getSampleMilestones: () => [
    { id: 'm1', domain: 'physical', milestone_name: 'Walk unaided', description: 'Walks without support', age_range_months_min: 12, age_range_months_max: 18, is_active: true },
  ],
}));

vi.mock('@/pages/preprimary/MilestoneRecordDialog', () => ({
  MilestoneRecordDialog: ({ open }: any) => open ? <div data-testid="milestone-dialog">MilestoneRecordDialog</div> : null,
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title }: { title?: string }) => <div data-testid="read-error">{title || 'read-error'}</div>,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ ...props }: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>
}));

import DevelopmentMilestones from '@/pages/preprimary/DevelopmentMilestones';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('DevelopmentMilestones', () => {
  beforeEach(() => {
    authState.tenantId = 't1';
    milestoneState.error = null;
    milestoneState.data = null;
  });

  it('INV-TRUTH-001: distinguishes a milestone outage from sample/empty milestones', () => {
    milestoneState.error = new Error('offline');
    const { getByTestId, queryByText } = wrap(<DevelopmentMilestones />);
    expect(getByTestId('read-error')).toBeTruthy();
    expect(queryByText('Walk unaided')).toBeNull();
    milestoneState.error = null;
  });

  it('renders without crashing', () => {
    const { container } = wrap(<DevelopmentMilestones />);
    expect(container).toBeTruthy();
  });

  it('renders the page heading', () => {
    const { getByText } = wrap(<DevelopmentMilestones />);
    expect(getByText('Developmental Milestones')).toBeTruthy();
  });

  it('renders child selection section', () => {
    const { getByText } = wrap(<DevelopmentMilestones />);
    expect(getByText('Select Child')).toBeTruthy();
  });

  it('renders child buttons from hook data', () => {
    const { getByText } = wrap(<DevelopmentMilestones />);
    expect(getByText('Amara Kwesi')).toBeTruthy();
  });

  it('renders a genuine empty state without substituting sample milestones', () => {
    const { getByText, queryByText } = wrap(<DevelopmentMilestones />);
    expect(getByText('No developmental milestones configured')).toBeTruthy();
    expect(queryByText('Walk unaided')).toBeNull();
  });

  it('does not render fabricated milestones when the query is disabled without a school context', () => {
    authState.tenantId = null;
    const { getByText, queryByText } = wrap(<DevelopmentMilestones />);
    expect(getByText('School context unavailable')).toBeTruthy();
    expect(queryByText('Walk unaided')).toBeNull();
    expect(queryByText('No developmental milestones configured')).toBeNull();
  });

  it('renders search input', () => {
    const { getByTestId } = wrap(<DevelopmentMilestones />);
    expect(getByTestId('input')).toBeTruthy();
  });
});
