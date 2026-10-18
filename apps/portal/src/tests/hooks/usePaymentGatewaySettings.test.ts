/**
 * Tests for usePaymentGatewaySettings hook
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';

const mockFetchMpesaSettings = vi.fn();
const mockFetchStripeSettings = vi.fn();
const mockUpsertMpesaSettings = vi.fn();
const mockUpsertStripeSettings = vi.fn();
const mockTestMpesaConnection = vi.fn();
const mockTestStripeConnection = vi.fn();

vi.mock('@/lib/api/financial', () => ({
  fetchMpesaSettings: (...args: unknown[]) => mockFetchMpesaSettings(...args),
  fetchStripeSettings: (...args: unknown[]) => mockFetchStripeSettings(...args),
  upsertMpesaSettings: (...args: unknown[]) => mockUpsertMpesaSettings(...args),
  upsertStripeSettings: (...args: unknown[]) => mockUpsertStripeSettings(...args),
  testMpesaConnection: (...args: unknown[]) => mockTestMpesaConnection(...args),
  testStripeConnection: (...args: unknown[]) => mockTestStripeConnection(...args),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'user-1', tenant_id: 'tenant-1' },
    user: { id: 'user-1' },
  }),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn() },
}));

import { usePaymentGatewaySettings } from '@/hooks/usePaymentGatewaySettings';
import { toast } from 'sonner';

describe('usePaymentGatewaySettings', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('loads M-Pesa and Stripe settings on mount', async () => {
    const mpesa = {
      shortcode: '123456',
      consumer_key: 'ck',
      consumer_secret: 'cs',
      passkey: 'pk',
      is_sandbox: true,
      is_enabled: true,
    };
    const stripe = {
      secret_key: 'sk_test',
      publishable_key: 'pk_test',
      webhook_secret: 'whsec',
      is_test_mode: true,
      is_enabled: true,
    };

    mockFetchMpesaSettings.mockResolvedValue(mpesa);
    mockFetchStripeSettings.mockResolvedValue(stripe);

    const { result } = renderHook(() => usePaymentGatewaySettings());

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.mpesaSettings).toEqual(mpesa);
    expect(result.current.stripeSettings).toEqual(stripe);
  });

  it('starts with isLoading true', () => {
    mockFetchMpesaSettings.mockReturnValue(new Promise(() => {}));
    mockFetchStripeSettings.mockReturnValue(new Promise(() => {}));

    const { result } = renderHook(() => usePaymentGatewaySettings());

    expect(result.current.isLoading).toBe(true);
  });

  it('keeps default state when settings are null', async () => {
    mockFetchMpesaSettings.mockResolvedValue(null);
    mockFetchStripeSettings.mockResolvedValue(null);

    const { result } = renderHook(() => usePaymentGatewaySettings());

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    // Defaults: empty strings, sandbox true, disabled
    expect(result.current.mpesaSettings.shortcode).toBe('');
    expect(result.current.stripeSettings.secret_key).toBe('');
  });

  it('leaves loadError null on a successful load', async () => {
    mockFetchMpesaSettings.mockResolvedValue(null);
    mockFetchStripeSettings.mockResolvedValue(null);

    const { result } = renderHook(() => usePaymentGatewaySettings());

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.loadError).toBeNull();
  });

  it('surfaces loadError when the settings fetch fails', async () => {
    // Previously this failure was swallowed to the logger and the page showed
    // blank fields with no feedback. The hook must now expose it via loadError
    // so the page can render an ErrorState.
    mockFetchMpesaSettings.mockRejectedValue(new Error('Network down'));
    mockFetchStripeSettings.mockResolvedValue(null);

    const { result } = renderHook(() => usePaymentGatewaySettings());

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.loadError).toBeInstanceOf(Error);
    expect(result.current.loadError?.message).toBe('Network down');
  });

  describe('saveMpesaSettings', () => {
    it('saves M-Pesa settings and shows success toast', async () => {
      mockFetchMpesaSettings.mockResolvedValue(null);
      mockFetchStripeSettings.mockResolvedValue(null);
      mockUpsertMpesaSettings.mockResolvedValue(undefined);

      const { result } = renderHook(() => usePaymentGatewaySettings());

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      const newSettings = {
        shortcode: '174379',
        consumer_key: 'new-ck',
        consumer_secret: 'new-cs',
        passkey: 'new-pk',
        is_sandbox: false,
        is_enabled: true,
      };

      let saveResult: { success: boolean } | undefined;
      await act(async () => {
        saveResult = await result.current.saveMpesaSettings(newSettings);
      });

      expect(saveResult?.success).toBe(true);
      // R25-SWEEP regression: upsertMpesaSettings(settings) derives tenant from the
      // JWT. The previous call passed (tenant_id, settings) so the UUID became the
      // POST body and the real settings were silently never saved. The settings
      // object MUST be the first (and only) arg — never the tenant id.
      expect(mockUpsertMpesaSettings).toHaveBeenCalledWith(newSettings);
      expect(mockUpsertMpesaSettings).not.toHaveBeenCalledWith('tenant-1', newSettings);
      expect(toast.success).toHaveBeenCalledWith('M-Pesa settings saved successfully');
    });

    it('returns error on save failure', async () => {
      mockFetchMpesaSettings.mockResolvedValue(null);
      mockFetchStripeSettings.mockResolvedValue(null);
      mockUpsertMpesaSettings.mockRejectedValue(new Error('Save failed'));

      const { result } = renderHook(() => usePaymentGatewaySettings());

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      let saveResult: { success: boolean; error?: string } | undefined;
      await act(async () => {
        saveResult = await result.current.saveMpesaSettings({
          shortcode: '',
          consumer_key: '',
          consumer_secret: '',
          passkey: '',
          is_sandbox: true,
          is_enabled: false,
        });
      });

      expect(saveResult?.success).toBe(false);
      expect(toast.error).toHaveBeenCalledWith(
        expect.stringContaining('Failed to save M-Pesa settings')
      );
    });
  });

  describe('saveStripeSettings', () => {
    it('saves Stripe settings and shows success toast', async () => {
      mockFetchMpesaSettings.mockResolvedValue(null);
      mockFetchStripeSettings.mockResolvedValue(null);
      mockUpsertStripeSettings.mockResolvedValue(undefined);

      const { result } = renderHook(() => usePaymentGatewaySettings());

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      const stripeSettings = {
        secret_key: 'sk_live_abc',
        publishable_key: 'pk_live_abc',
        webhook_secret: 'whsec_abc',
        is_test_mode: false,
        is_enabled: true,
      };

      let saveResult: { success: boolean } | undefined;
      await act(async () => {
        saveResult = await result.current.saveStripeSettings(stripeSettings);
      });

      expect(saveResult?.success).toBe(true);
      // R25-SWEEP regression: upsertStripeSettings(settings) must receive the
      // settings as its first arg (tenant comes from the JWT). Passing tenant_id
      // leading sent the UUID as the body, so Stripe settings were never saved.
      expect(mockUpsertStripeSettings).toHaveBeenCalledWith(stripeSettings);
      expect(mockUpsertStripeSettings).not.toHaveBeenCalledWith('tenant-1', stripeSettings);
      expect(toast.success).toHaveBeenCalledWith('Stripe settings saved successfully');
    });
  });

  describe('testMpesaConnection', () => {
    it('shows success toast when connection succeeds', async () => {
      mockFetchMpesaSettings.mockResolvedValue(null);
      mockFetchStripeSettings.mockResolvedValue(null);
      mockTestMpesaConnection.mockResolvedValue({ success: true });

      const { result } = renderHook(() => usePaymentGatewaySettings());

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      let testResult: { success: boolean } | undefined;
      await act(async () => {
        testResult = await result.current.testMpesaConnection();
      });

      expect(testResult?.success).toBe(true);
      expect(toast.success).toHaveBeenCalledWith('M-Pesa connection successful!');
    });

    it('shows error toast when connection fails', async () => {
      mockFetchMpesaSettings.mockResolvedValue(null);
      mockFetchStripeSettings.mockResolvedValue(null);
      mockTestMpesaConnection.mockResolvedValue({ success: false, error: 'Invalid credentials' });

      const { result } = renderHook(() => usePaymentGatewaySettings());

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      let testResult: { success: boolean } | undefined;
      await act(async () => {
        testResult = await result.current.testMpesaConnection();
      });

      expect(testResult?.success).toBe(false);
      expect(toast.error).toHaveBeenCalledWith(
        'M-Pesa connection failed: Invalid credentials'
      );
    });

    it('renders the backend connection-test message on failure', async () => {
      mockFetchMpesaSettings.mockResolvedValue(null);
      mockFetchStripeSettings.mockResolvedValue(null);
      mockTestMpesaConnection.mockResolvedValue({
        success: false,
        message: 'Stored credentials were rejected',
      });

      const { result } = renderHook(() => usePaymentGatewaySettings());
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      await act(async () => {
        await result.current.testMpesaConnection();
      });

      expect(toast.error).toHaveBeenCalledWith(
        'M-Pesa connection failed: Stored credentials were rejected',
      );
    });

    it('refuses to test an unsaved M-Pesa draft the backend cannot consume', async () => {
      mockFetchMpesaSettings.mockResolvedValue({
        shortcode: '174379', consumer_key: 'stored-key', consumer_secret: '',
        passkey: '', is_sandbox: true, is_enabled: true, is_configured: true,
      });
      mockFetchStripeSettings.mockResolvedValue(null);
      const { result } = renderHook(() => usePaymentGatewaySettings());
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      act(() => result.current.setMpesaSettings({
        ...result.current.mpesaSettings,
        consumer_key: 'unsaved-key',
      }));
      let testResult: { success: boolean; error?: string } | undefined;
      await act(async () => {
        testResult = await result.current.testMpesaConnection();
      });

      expect(result.current.mpesaHasUnsavedChanges).toBe(true);
      expect(testResult).toEqual({
        success: false,
        error: 'Save M-Pesa settings before testing the connection',
      });
      expect(mockTestMpesaConnection).not.toHaveBeenCalled();
    });

    it('tests M-Pesa after the same draft has been saved', async () => {
      mockFetchMpesaSettings.mockResolvedValue(null);
      mockFetchStripeSettings.mockResolvedValue(null);
      mockUpsertMpesaSettings.mockResolvedValue(undefined);
      mockTestMpesaConnection.mockResolvedValue({ success: true });
      const { result } = renderHook(() => usePaymentGatewaySettings());
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      const draft = {
        shortcode: '174379', consumer_key: 'new-key', consumer_secret: 'secret',
        passkey: 'passkey', is_sandbox: true, is_enabled: true,
      };

      await act(async () => {
        await result.current.saveMpesaSettings(draft);
      });
      await act(async () => {
        await result.current.testMpesaConnection();
      });

      expect(result.current.mpesaHasUnsavedChanges).toBe(false);
      expect(mockTestMpesaConnection).toHaveBeenCalledTimes(1);
      expect(mockTestMpesaConnection).toHaveBeenCalledWith();
    });
  });

  describe('testStripeConnection', () => {
    it('refuses to test an unsaved Stripe draft', async () => {
      mockFetchMpesaSettings.mockResolvedValue(null);
      mockFetchStripeSettings.mockResolvedValue({
        publishable_key: 'pk_test_stored', is_enabled: true, is_configured: true,
      });
      const { result } = renderHook(() => usePaymentGatewaySettings());
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      act(() => result.current.setStripeSettings({
        ...result.current.stripeSettings,
        secret_key: 'sk_test_unsaved',
      }));
      await act(async () => {
        await result.current.testStripeConnection();
      });

      expect(result.current.stripeHasUnsavedChanges).toBe(true);
      expect(mockTestStripeConnection).not.toHaveBeenCalled();
      expect(toast.error).toHaveBeenCalledWith(
        'Save Stripe settings before testing the connection',
      );
    });
  });

  describe('mpesaConfigured / stripeConfigured', () => {
    it('marks mpesaConfigured as truthy when all fields present', async () => {
      mockFetchMpesaSettings.mockResolvedValue({
        shortcode: '174379',
        consumer_key: 'ck',
        consumer_secret: 'cs',
        passkey: 'pk',
        is_sandbox: true,
        is_enabled: true,
      });
      mockFetchStripeSettings.mockResolvedValue(null);

      const { result } = renderHook(() => usePaymentGatewaySettings());

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.mpesaConfigured).toBeTruthy();
    });

    it('marks mpesaConfigured as falsy when fields are empty', async () => {
      mockFetchMpesaSettings.mockResolvedValue(null);
      mockFetchStripeSettings.mockResolvedValue(null);

      const { result } = renderHook(() => usePaymentGatewaySettings());

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.mpesaConfigured).toBeFalsy();
    });

    it('uses the safe is_configured signals when stored secrets are redacted', async () => {
      mockFetchMpesaSettings.mockResolvedValue({
        business_shortcode: '174379',
        is_sandbox: false,
        is_enabled: true,
        is_configured: true,
      });
      mockFetchStripeSettings.mockResolvedValue({
        publishable_key: 'pk_live_public',
        is_enabled: true,
        is_configured: true,
      });

      const { result } = renderHook(() => usePaymentGatewaySettings());
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.mpesaConfigured).toBe(true);
      expect(result.current.stripeConfigured).toBe(true);
    });
  });
});
