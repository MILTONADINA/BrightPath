import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' }) }));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

vi.mock('@/hooks/usePlanGating', () => ({
  useTenantPlan: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/lib/api/settings', () => ({
  fetchAISettingsDetailed: vi.fn(),
  upsertAISettingsDetailed: vi.fn(),
  updateAISettingsDetailed: vi.fn()
}));

vi.mock('@/lib/features/featureRegistry', () => ({
  getFeaturesByCategory: vi.fn()
}));

vi.mock('@/lib/features/usageTracking', () => ({
  getUsageSummary: vi.fn()
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>,
  AlertTitle: ({ children, ...props }: any) => <div data-testid="alerttitle" {...props}>{children}</div>
}));

vi.mock('@/pages/settings/AISettingsUsageSection', () => ({
  AISettingsUsageSection: (props: any) => <div data-testid="AISettingsUsageSection">{props.children || 'AISettingsUsageSection'}</div>
}));

vi.mock('@/pages/settings/AISettingsFeatureToggles', () => ({
  AISettingsFeatureToggles: (props: any) => <div data-testid="AISettingsFeatureToggles">{props.children || 'AISettingsFeatureToggles'}</div>
}));

vi.mock('@/pages/settings/AISettingsLanguageCard', () => ({
  AISettingsLanguageCard: (props: any) => <div data-testid="AISettingsLanguageCard">{props.children || 'AISettingsLanguageCard'}</div>
}));

import AISettings from '@/pages/settings/AISettings';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AISettings', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<AISettings />);
    expect(container).toBeTruthy();
  });
});
