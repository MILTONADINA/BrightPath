import { describe, it, expect, vi } from 'vitest';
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

vi.mock('@/lib/api/institution', () => ({

}));

vi.mock('@/hooks/useSubjectCatalog', () => ({
  useSubjects: () => ({ data: [{ id: 's1', name: 'Mathematics' }, { id: 's2', name: 'Physics' }] }),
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

import { FormStreamingCombinationsTab } from '@/pages/secondary/FormStreamingCombinationsTab';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('FormStreamingCombinationsTab', () => {
  it('shows the no-combinations message for an empty list', () => {
    const { getByText } = wrap(<FormStreamingCombinationsTab combinations={[]} />);
    expect(getByText('No subject combinations defined yet.')).toBeTruthy();
  });

  it('renders real subjects (uuids resolved to names) and the stream badge', () => {
    const combinations = [
      { id: 'c1', name: 'Science A', code: 'SCA', stream_type: 'science', subjects: ['s1', 's2'] },
    ] as any;
    wrap(<FormStreamingCombinationsTab combinations={combinations} />);
    // subjects uuid[] resolved to catalog names, not the never-populated compulsory/elective fields
    expect(screen.getByText('Mathematics')).toBeTruthy();
    expect(screen.getByText('Physics')).toBeTruthy();
    expect(screen.getByText('science')).toBeTruthy();
  });

  it('falls back to the uuid when a subject is not in the catalog', () => {
    const combinations = [
      { id: 'c2', name: 'Arts B', code: 'ARB', stream_type: 'arts', subjects: ['unknown-uuid'] },
    ] as any;
    wrap(<FormStreamingCombinationsTab combinations={combinations} />);
    expect(screen.getByText('unknown-uuid')).toBeTruthy();
  });
});
