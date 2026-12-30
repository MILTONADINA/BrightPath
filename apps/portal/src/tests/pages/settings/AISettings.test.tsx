import { describe, it, expect, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

vi.mock('@/hooks/usePlanGating', () => ({
  useTenantPlan: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/lib/api/settings', () => ({
  fetchAISettingsDetailed: vi.fn(),
  updateAISettingsDetailed: vi.fn()
}));

vi.mock('@/lib/features/featureRegistry', () => ({
  getFeaturesByCategory: vi.fn(() => [])
}));

vi.mock('@/lib/features/usageTracking', () => ({
  getUsageSummary: vi.fn()
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>,
  AlertTitle: ({ children, ...props }: any) => <div data-testid="alerttitle" {...props}>{children}</div>
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title }: { title: string }) => <div>{title}</div>,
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
import * as settingsApi from '@/lib/api/settings';

const wrap = (ui: React.ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
  );
};

describe('AISettings', () => {
  it('renders the AI Features page sections for an existing row without auto-creating one', async () => {
    vi.clearAllMocks();
    vi.mocked(settingsApi.fetchAISettingsDetailed).mockResolvedValue({ summaries_enabled: false });
    const { findByRole, getByTestId, getByText } = wrap(<AISettings />);
    expect(await findByRole('heading', { level: 1, name: 'AI Features' })).toBeTruthy();
    expect(getByText('Local Processing Only')).toBeTruthy();
    expect(getByTestId('AISettingsFeatureToggles')).toBeTruthy();
    expect(getByTestId('AISettingsLanguageCard')).toBeTruthy();
    expect(settingsApi.fetchAISettingsDetailed).toHaveBeenCalledTimes(1);
    expect(settingsApi.updateAISettingsDetailed).not.toHaveBeenCalled();
  });

  it('first-load (no row) auto-creates via PATCH then re-fetches — never POSTs a nonexistent route', async () => {
    vi.clearAllMocks();
    const fetchMock = vi.mocked(settingsApi.fetchAISettingsDetailed);
    const updateMock = vi.mocked(settingsApi.updateAISettingsDetailed);
    // First fetch: no row yet (null). Second fetch (after PATCH auto-create): populated row.
    fetchMock
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ summaries_enabled: true } as any);
    updateMock.mockResolvedValue(undefined as any);

    wrap(<AISettings />);

    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    // No client-supplied tenant_id is passed (derived from JWT server-side).
    expect(updateMock.mock.calls[0][0]).not.toHaveProperty('tenant_id');
    expect(updateMock.mock.calls[0][0]).toMatchObject({ summaries_enabled: true });
    // Re-fetch happens after the PATCH so the query data is populated.
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  });

  it('does not initialize defaults when the settings read fails', async () => {
    vi.clearAllMocks();
    vi.mocked(settingsApi.fetchAISettingsDetailed).mockRejectedValue(
      new Error('read failed'),
    );

    const { findByText } = wrap(<AISettings />);

    expect(await findByText('AI settings unavailable')).toBeTruthy();
    expect(settingsApi.updateAISettingsDetailed).not.toHaveBeenCalled();
  });
});
