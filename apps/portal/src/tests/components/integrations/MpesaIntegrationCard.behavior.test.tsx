import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MpesaIntegrationCard } from '@/components/integrations/MpesaIntegrationCard';

const api = vi.hoisted(() => ({ fetch: vi.fn(), save: vi.fn(), post: vi.fn() }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('@/lib/api/settings', () => ({
  fetchMpesaSettings: api.fetch,
  upsertMpesaSettings: api.save,
}));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post: api.post } }));
vi.mock('sonner', () => ({ toast }));

const saved = {
  id: 'saved-mpesa',
  shortcode: '174379',
  consumer_key: 'k'.repeat(24),
  environment: 'sandbox',
  is_configured: true,
};

function mount() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}><MpesaIntegrationCard /></QueryClientProvider>,
  );
}

function field(label: RegExp): HTMLInputElement {
  return screen.getByLabelText(label) as HTMLInputElement;
}

describe('M-Pesa configuration through real form controls', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.fetch.mockResolvedValue(saved);
    api.save.mockResolvedValue(saved);
    api.post.mockResolvedValue({ data: { success: true } });
  });

  it('preserves stored secrets and every unedited field when changing the shortcode', async () => {
    mount();
    await screen.findByDisplayValue(saved.shortcode);
    expect(field(/Consumer Key/).value).toBe(saved.consumer_key);
    expect(field(/Consumer Secret/).value).toBe('');
    expect(field(/Passkey/).value).toBe('');
    expect(field(/Consumer Secret/).placeholder).toMatch(/leave blank to keep/);
    expect(field(/Consumer Secret/).type).toBe('password');
    expect(field(/Passkey/).type).toBe('password');
    fireEvent.change(field(/Business Shortcode/), { target: { value: '654321' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Configuration' }));
    await waitFor(() => expect(api.save).toHaveBeenCalledExactlyOnceWith({
      consumer_key: saved.consumer_key,
      shortcode: '654321',
      environment: 'sandbox',
    }));
    expect(api.post).not.toHaveBeenCalled();
  });

  it('saves newly entered credentials and the selected environment through NestJS', async () => {
    api.fetch.mockResolvedValue(null);
    mount();
    await screen.findByLabelText(/Business Shortcode/);
    fireEvent.change(field(/Business Shortcode/), { target: { value: '654321' } });
    fireEvent.change(field(/Consumer Key/), { target: { value: 'n'.repeat(24) } });
    fireEvent.change(field(/Consumer Secret/), { target: { value: 's'.repeat(24) } });
    fireEvent.change(field(/Passkey/), { target: { value: 'p'.repeat(24) } });
    fireEvent.click(field(/Use Sandbox/));
    expect(field(/Use Sandbox/).checked).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Save Configuration' }));
    await waitFor(() => expect(api.save).toHaveBeenCalledExactlyOnceWith({
      consumer_key: 'n'.repeat(24),
      consumer_secret: 's'.repeat(24),
      passkey: 'p'.repeat(24),
      environment: 'production',
      shortcode: '654321',
    }));
  });

  it('tests entered credentials using the backend endpoint and honors a negative result', async () => {
    api.post.mockResolvedValue({ data: { success: false, error: 'Provider rejected credentials' } });
    mount();
    await screen.findByDisplayValue(saved.shortcode);
    fireEvent.change(field(/Consumer Secret/), { target: { value: 's'.repeat(24) } });
    fireEvent.change(field(/Passkey/), { target: { value: 'p'.repeat(24) } });
    fireEvent.click(screen.getByRole('button', { name: 'Test Connection' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledExactlyOnceWith('/integrations/test/mpesa', {
      provider: 'safaricom',
      credentials: {
        shortcode: saved.shortcode,
        consumerKey: saved.consumer_key,
        consumerSecret: 's'.repeat(24),
        isSandbox: true,
      },
    }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Provider rejected credentials'));
    expect(api.save).not.toHaveBeenCalled();
  });

  it('rejects an invalid replacement secret before sending any mutation', async () => {
    mount();
    await screen.findByDisplayValue(saved.shortcode);
    fireEvent.change(field(/Consumer Secret/), { target: { value: 'short' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Configuration' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Consumer secret must be at least 20 characters'));
    expect(api.save).not.toHaveBeenCalled();
    expect(api.post).not.toHaveBeenCalled();
  });
});
