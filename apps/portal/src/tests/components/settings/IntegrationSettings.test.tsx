import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

type Settings = { is_configured?: boolean; is_enabled?: boolean; is_active?: boolean };
const h = vi.hoisted(() => ({
  navigate: vi.fn(),
  mpesa: { data: undefined as Settings | undefined, isLoading: false, error: null as Error | null, refetch: vi.fn() },
  fetchSmsSettings: vi.fn(),
  fetchWhatsappSettings: vi.fn(),
}));

vi.mock('react-router-dom', () => ({ useNavigate: () => h.navigate }));
vi.mock('@/hooks/useIntegrations', () => ({ useMpesaSettings: () => h.mpesa }));
vi.mock('@/lib/api/settings', () => ({
  fetchSmsSettings: () => h.fetchSmsSettings(),
  fetchWhatsappSettings: () => h.fetchWhatsappSettings(),
}));
vi.mock('@/components/settings/PaymentGatewaySettings', () => ({
  PaymentGatewaySettings: () => <div data-testid="payment-gateway-settings" />,
}));
vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: { title: string; retry: () => void }) => <button onClick={retry}>{title}</button>,
}));

import { IntegrationSettings } from '@/components/settings/IntegrationSettings';

const wrap = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><IntegrationSettings /></QueryClientProvider>);
};

// The integration card: the nearest ancestor of the name that also holds the card's button.
const card = (name: string): HTMLElement => {
  let el: HTMLElement | null = screen.getByText(name);
  while (el && !el.querySelector('button')) el = el.parentElement;
  if (!el) throw new Error(`no card for ${name}`);
  return el;
};

describe('IntegrationSettings', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.mpesa = { data: { is_configured: true, is_enabled: true }, isLoading: false, error: null, refetch: vi.fn() };
    h.fetchSmsSettings.mockResolvedValue({ is_configured: true, is_active: false });
    h.fetchWhatsappSettings.mockResolvedValue({ is_configured: false });
  });

  it("derives each connected integration's badge from the tenant's settings rows", async () => {
    wrap();
    await waitFor(() => expect(card('SMS Gateway')).toHaveTextContent('Connected · switched off'));
    expect(card('M-Pesa')).toHaveTextContent('Active');
    expect(card('WhatsApp Business')).toHaveTextContent('Not connected');
    expect(h.fetchSmsSettings).toHaveBeenCalledTimes(1);
    expect(h.fetchWhatsappSettings).toHaveBeenCalledTimes(1);
  });

  it('reports roadmap integrations as "Not available yet" with a disabled control', async () => {
    wrap();
    const ai = card('AI Notes Generator');
    expect(ai).toHaveTextContent('No configuration ships for this integration yet.');
    expect(ai.querySelector('button')).toBeDisabled();
    await waitFor(() => expect(card('M-Pesa')).toHaveTextContent('Active'));
  });

  it('Configure on a connected integration navigates to the integrations screen', async () => {
    wrap();
    const configure = card('M-Pesa').querySelector('button') as HTMLButtonElement;
    expect(configure).toHaveTextContent('Configure');
    fireEvent.click(configure);
    expect(h.navigate).toHaveBeenCalledWith('/admin/integrations');
    await waitFor(() => expect(h.fetchSmsSettings).toHaveBeenCalled());
  });

  it('shows no statuses at all, only a retryable error, when any settings read fails', async () => {
    h.fetchWhatsappSettings.mockRejectedValue(new Error('offline'));
    wrap();
    const err = await screen.findByRole('button', { name: 'Integration status unavailable' });
    expect(screen.queryByText('M-Pesa')).toBeNull();
    fireEvent.click(err);
    expect(h.mpesa.refetch).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(h.fetchWhatsappSettings).toHaveBeenCalledTimes(2));
  });

  it('toggles the payment gateway configuration panel', () => {
    wrap();
    expect(screen.queryByTestId('payment-gateway-settings')).toBeNull();
    const toggle = screen.getAllByRole('button', { name: 'Configure' })[0];
    fireEvent.click(toggle);
    expect(screen.getByTestId('payment-gateway-settings')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Hide' }));
    expect(screen.queryByTestId('payment-gateway-settings')).toBeNull();
  });
});
