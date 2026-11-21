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

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

const stepProps: { current: Record<string, unknown> | null } = { current: null };

vi.mock('@/components/onboarding/steps/DataImportStep', () => ({
  DataImportStep: (props: any) => {
    stepProps.current = props;
    return <div data-testid="dataimportstep" />;
  }
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

import DataImportPage from '@/pages/admin/DataImport';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('DataImportPage', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<DataImportPage />);
    expect(container).toBeTruthy();
  });

  // INV-TRUTH-003: DataImportStep renders its "Skip for Now" button only when a
  // skip handler is supplied. The standalone admin page has nothing to skip, so
  // it must not hand the step a no-op handler: that rendered an operable button
  // with no effect. The onNext assertion proves props reach the step at all, so
  // the onSkip absence is a real absence and not an unmounted mock.
  it('does not hand the import step a skip handler', () => {
    wrap(<DataImportPage />);
    expect(typeof stepProps.current?.onNext).toBe('function');
    expect(Object.prototype.hasOwnProperty.call(stepProps.current ?? {}, 'onSkip')).toBe(false);
  });
});
