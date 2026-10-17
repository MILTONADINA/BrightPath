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
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

import { TemplatesTable, TemplatesStatsCards } from '@/pages/platform/TemplatesTable';
import type { EmailTemplate } from '@/pages/platform/TemplatesTable';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const sampleTemplates: EmailTemplate[] = [
  {
    id: 't-1',
    name: 'Welcome Email',
    subject: 'Welcome',
    body: 'Hello {{user_name}}',
    type: 'email',
    category: 'system',
    variables: ['user_name'],
    is_active: true,
  },
  {
    id: 't-2',
    name: 'Fee Reminder',
    subject: '',
    body: 'Pay your fees {{amount}}',
    type: 'sms',
    category: 'billing',
    variables: ['amount'],
    is_active: false,
  },
];

describe('TemplatesStatsCards', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<TemplatesStatsCards templates={sampleTemplates} />);
    expect(container).toBeTruthy();
  });

  it('renders with undefined templates', () => {
    const { container } = wrap(<TemplatesStatsCards templates={undefined} />);
    expect(container).toBeTruthy();
  });
});

describe('TemplatesTable', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <TemplatesTable
        templates={sampleTemplates}
        filteredTemplates={sampleTemplates}
        filterType="all"
        onFilterTypeChange={vi.fn()}
        onPreview={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />
    );
    expect(container).toBeTruthy();
  });

  it('renders with empty filtered list', () => {
    const { container } = wrap(
      <TemplatesTable
        templates={sampleTemplates}
        filteredTemplates={[]}
        filterType="push"
        onFilterTypeChange={vi.fn()}
        onPreview={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />
    );
    expect(container).toBeTruthy();
  });

  it('renders with undefined filteredTemplates', () => {
    const { container } = wrap(
      <TemplatesTable
        templates={undefined}
        filteredTemplates={undefined}
        filterType="all"
        onFilterTypeChange={vi.fn()}
        onPreview={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />
    );
    expect(container).toBeTruthy();
  });
});
