import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({
  fetchWhatsappSettings: vi.fn(),
  upsertWhatsappSettings: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: h.toast }));
vi.mock('@/lib/external-links', () => ({ getExternalLink: () => 'https://business.example/whatsapp' }));
vi.mock('@/lib/api/settings', () => ({
  fetchWhatsappSettings: () => h.fetchWhatsappSettings(),
  upsertWhatsappSettings: (payload: unknown) => h.upsertWhatsappSettings(payload),
}));

import { WhatsAppIntegrationCard } from '@/components/integrations/WhatsAppIntegrationCard';

const wrap = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={qc}><WhatsAppIntegrationCard /></QueryClientProvider>);
};

const TOKEN = 'E'.repeat(60);

describe('WhatsAppIntegrationCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.fetchWhatsappSettings.mockResolvedValue(null);
    h.upsertWhatsappSettings.mockResolvedValue({});
  });

  it('for an unconfigured tenant shows "Not Configured" and keeps Save disabled until a phone number ID is entered', async () => {
    wrap();
    const save = await screen.findByRole('button', { name: 'Save Configuration' });
    expect(screen.getByText('WhatsApp Integration')).toBeInTheDocument();
    expect(screen.getByText('Not Configured')).toBeInTheDocument();
    expect(save).toBeDisabled();
    expect(screen.getByRole('link', { name: 'WhatsApp Business Manager' })).toHaveAttribute('href', 'https://business.example/whatsapp');
    fireEvent.change(screen.getByLabelText('Phone Number ID *'), { target: { value: '1234567890' } });
    expect(save).toBeEnabled();
  });

  it('saves a new configuration with the exact upsert payload and confirms it', async () => {
    wrap();
    await screen.findByRole('button', { name: 'Save Configuration' });
    fireEvent.change(screen.getByLabelText('Phone Number ID *'), { target: { value: '1234567890' } });
    fireEvent.change(screen.getByLabelText(/Access Token/), { target: { value: TOKEN } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Configuration' }));
    await waitFor(() => {
      expect(h.upsertWhatsappSettings).toHaveBeenCalledWith({
        provider: 'meta',
        api_key: TOKEN,
        phone_number_id: '1234567890',
        business_account_id: undefined,
        is_active: false,
      });
    });
    await waitFor(() => expect(h.toast.success).toHaveBeenCalledWith('WhatsApp settings saved successfully'));
  });

  it('rejects an invalid phone number ID with the validation message and does not save', async () => {
    wrap();
    await screen.findByRole('button', { name: 'Save Configuration' });
    fireEvent.change(screen.getByLabelText('Phone Number ID *'), { target: { value: 'abc' } });
    fireEvent.change(screen.getByLabelText(/Access Token/), { target: { value: TOKEN } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Configuration' }));
    expect(h.toast.error).toHaveBeenCalledWith('Phone number ID must be at least 10 characters');
    expect(h.upsertWhatsappSettings).not.toHaveBeenCalled();
  });

  it('for a configured tenant pre-fills the IDs, keeps the stored token when left blank, and omits api_key', async () => {
    h.fetchWhatsappSettings.mockResolvedValue({ phone_number_id: '9876543210', business_account_id: 'BA1', is_configured: true, is_active: true });
    wrap();
    await waitFor(() => expect(screen.getByLabelText('Phone Number ID *')).toHaveValue('9876543210'));
    expect(screen.getByText('Configured')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/leave blank to keep/)).toHaveValue('');
    fireEvent.click(screen.getByRole('button', { name: 'Save Configuration' }));
    await waitFor(() => {
      expect(h.upsertWhatsappSettings).toHaveBeenCalledWith({
        provider: 'meta',
        phone_number_id: '9876543210',
        business_account_id: 'BA1',
        is_active: true,
      });
    });
  });

  it('reports a failed save instead of claiming success', async () => {
    h.upsertWhatsappSettings.mockRejectedValue(new Error('403 Forbidden'));
    wrap();
    await screen.findByRole('button', { name: 'Save Configuration' });
    fireEvent.change(screen.getByLabelText('Phone Number ID *'), { target: { value: '1234567890' } });
    fireEvent.change(screen.getByLabelText(/Access Token/), { target: { value: TOKEN } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Configuration' }));
    await waitFor(() => expect(h.toast.error).toHaveBeenCalledWith('Failed to save settings: 403 Forbidden'));
    expect(h.toast.success).not.toHaveBeenCalled();
  });
});
