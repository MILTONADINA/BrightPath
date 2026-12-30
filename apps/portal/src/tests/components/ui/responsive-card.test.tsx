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
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>
}));

import { ResponsiveCard } from '@/components/ui/responsive-card';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ResponsiveCard', () => {
  it('shows the title, description, header action and body content', () => {
    const { getByTestId, getByRole } = wrap(
      <ResponsiveCard title="Fee summary" description="Term 2 collections" className="fees" headerAction={<button>Export</button>}>
        <span>content</span>
      </ResponsiveCard>
    );
    expect(getByTestId('cardtitle')).toHaveTextContent('Fee summary');
    expect(getByTestId('carddescription')).toHaveTextContent('Term 2 collections');
    expect(getByRole('button', { name: 'Export' })).toBeInTheDocument();
    expect(getByTestId('cardcontent')).toHaveTextContent('content');
    expect(getByTestId('card')).toHaveClass('fees');
  });

  it('omits the description element when no description is given', () => {
    const { queryByTestId } = wrap(<ResponsiveCard title="Only title"><span>body</span></ResponsiveCard>);
    expect(queryByTestId('carddescription')).toBeNull();
  });
});
