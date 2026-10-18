/**
 * Settings → Integrations must report the tenant's real integration state.
 *
 * INV-TRUTH-002 / INV-TRUTH-003. Every card in this tab used to be built from a
 * module-local literal: M-Pesa and the three AI tools carried
 * `configured: true, enabled: true`, so the badge printed "Active" and the
 * toggle rendered ON for a tenant that had never entered a credential. The
 * toggle had no `onCheckedChange` and the "Configure" button no `onClick`, so
 * operating either one did nothing at all.
 *
 * Only the API layer is mocked here — the real hook, the real status derivation
 * and the real MUI card/badge/button render, so the assertions are about what a
 * school admin actually sees.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const fetchMpesaSettings = vi.fn();
const fetchSmsSettings = vi.fn();
const fetchWhatsappSettings = vi.fn();

vi.mock('@/lib/api/integrations', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('@/lib/api/integrations');
  return { ...actual, fetchMpesaSettings: () => fetchMpesaSettings() };
});

vi.mock('@/lib/api/settings', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('@/lib/api/settings');
  return {
    ...actual,
    fetchSmsSettings: () => fetchSmsSettings(),
    fetchWhatsappSettings: () => fetchWhatsappSettings(),
  };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Admin' },
    user: { id: 'u1' },
    roles: [{ role: 'admin' }],
    hasRole: () => true,
    isLoading: false,
  }),
}));

vi.mock('@/components/settings/PaymentGatewaySettings', () => ({
  PaymentGatewaySettings: () => <div data-testid="gateway-settings" />,
}));

import { IntegrationSettings } from '@/components/settings/IntegrationSettings';

function renderTab() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/settings']}>
        <Routes>
          <Route path="/settings" element={<IntegrationSettings />} />
          <Route
            path="/admin/integrations"
            element={<div data-testid="integrations-page">integrations</div>}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** The card whose title matches `name`, so per-integration state is asserted. */
function cardFor(name: string): HTMLElement {
  const title = screen.getByText(name);
  const card = title.closest('div.MuiPaper-root, [data-testid="card"]')
    ?? title.parentElement?.parentElement?.parentElement?.parentElement;
  if (!card) throw new Error(`no card for ${name}`);
  return card as HTMLElement;
}

describe('IntegrationSettings reports real tenant state', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchSmsSettings.mockResolvedValue(null);
    fetchWhatsappSettings.mockResolvedValue(null);
    fetchMpesaSettings.mockResolvedValue(null);
  });
  afterEach(cleanup);

  it('does not claim M-Pesa is Active for a tenant that never configured it', async () => {
    renderTab();
    await screen.findByText('M-Pesa');
    // The literal build printed "Active" here with no tenant read at all.
    expect(cardFor('M-Pesa')).not.toHaveTextContent('Active');
    await waitFor(() =>
      expect(cardFor('M-Pesa')).toHaveTextContent('Not connected'),
    );
    expect(fetchMpesaSettings).toHaveBeenCalled();
  });

  it('says Active only when credentials are stored AND collection is switched on', async () => {
    fetchMpesaSettings.mockResolvedValue({ id: 'm1', is_configured: true, is_enabled: true });
    renderTab();
    await waitFor(() => expect(cardFor('M-Pesa')).toHaveTextContent('Active'));
  });

  it('reports a configured-but-switched-off gateway as off, not Active', async () => {
    fetchMpesaSettings.mockResolvedValue({ id: 'm1', is_configured: true, is_enabled: false });
    renderTab();
    await waitFor(() =>
      expect(cardFor('M-Pesa')).toHaveTextContent('switched off'),
    );
    expect(cardFor('M-Pesa').textContent).not.toMatch(/(^|[^y] )Active/);
  });

  it('does not advertise the AI tools as Active — nothing per-tenant exists to read', async () => {
    renderTab();
    await screen.findByText('AI Notes Generator');
    for (const name of ['AI Notes Generator', 'AI Homework Creator', 'AI Quiz Generator']) {
      expect(cardFor(name)).not.toHaveTextContent('Active');
      expect(cardFor(name)).toHaveTextContent('Not available yet');
    }
  });

  it('reports no status at all while the settings lookup is failing', async () => {
    fetchMpesaSettings.mockRejectedValue(new Error('settings service 500'));
    renderTab();
    await waitFor(() =>
      expect(screen.getByText(/Integration status unavailable/i)).toBeTruthy(),
    );
    expect(screen.queryByText('M-Pesa')).toBeNull();
    expect(screen.queryByText('Active')).toBeNull();
    expect(screen.queryByText('Not connected')).toBeNull();
  });

  it('Configure takes the admin to the screen that can actually change it', async () => {
    fetchMpesaSettings.mockResolvedValue({ id: 'm1', is_configured: true, is_enabled: true });
    renderTab();
    await waitFor(() => expect(cardFor('M-Pesa')).toHaveTextContent('Active'));
    const button = Array.from(
      cardFor('M-Pesa').querySelectorAll('button'),
    ).find((b) => /Configure/i.test(b.textContent || ''));
    expect(button).toBeTruthy();
    await userEvent.click(button as HTMLButtonElement);
    expect(screen.getByTestId('integrations-page')).toBeTruthy();
  });

  it('offers no operable control for an integration the platform cannot configure', async () => {
    renderTab();
    await screen.findByText('Zoom');
    const buttons = Array.from(cardFor('Zoom').querySelectorAll('button'));
    expect(buttons.length).toBeGreaterThan(0);
    for (const b of buttons) expect(b).toBeDisabled();
    // and no toggle bound to a constant
    expect(cardFor('Zoom').querySelectorAll('input[type="checkbox"]').length).toBe(0);
  });
});
