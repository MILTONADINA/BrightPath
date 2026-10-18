/**
 * Tests for lib/api/payments.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
  },
}));

const mockGetUser = vi.fn();
vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: {
    auth: {
      getUser: (...args: unknown[]) => mockGetUser(...args),
    },
  },
}));

import {
  getPlatformStripeSettings,
  getCurrentProfile,
} from '@/lib/api/payments';

describe('api/payments', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: null });
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });
  });

  // ---- getPlatformStripeSettings ----

  it('getPlatformStripeSettings calls GET /platform/stripe-settings', async () => {
    mockGet.mockResolvedValue({
      data: { enabled: true, publishable_key: 'pk_test_abc' },
    });
    const result = await getPlatformStripeSettings();
    expect(mockGet).toHaveBeenCalledWith('/platform/stripe-settings');
    expect(result?.enabled).toBe(true);
    expect(result?.publishable_key).toBe('pk_test_abc');
  });

  it('getPlatformStripeSettings returns null when not configured', async () => {
    mockGet.mockResolvedValue({ data: null });
    const result = await getPlatformStripeSettings();
    expect(result).toBeNull();
  });

  it('getPlatformStripeSettings returns disabled settings', async () => {
    mockGet.mockResolvedValue({
      data: { enabled: false, publishable_key: '' },
    });
    const result = await getPlatformStripeSettings();
    expect(result?.enabled).toBe(false);
  });

  // ---- getCurrentProfile ----

  it('getCurrentProfile returns null when no supabase user', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null } });
    const result = await getCurrentProfile();
    expect(result).toBeNull();
    expect(mockGet).not.toHaveBeenCalled();
  });

  it('getCurrentProfile calls GET /users/me/profile when user is authenticated', async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: 'supabase-user-1' } }, error: null });
    mockGet.mockResolvedValue({
      data: { id: 'profile1', tenant_id: 't1', full_name: 'John Doe', email: 'john@school.ke' },
    });
    const result = await getCurrentProfile();
    expect(mockGet).toHaveBeenCalledWith('/users/me/profile');
    expect(result?.id).toBe('profile1');
    expect(result?.tenant_id).toBe('t1');
  });

  it('getCurrentProfile returns profile data with optional fields', async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: 'supabase-user-2' } }, error: null });
    mockGet.mockResolvedValue({
      data: { id: 'profile2', tenant_id: 't2' },
    });
    const result = await getCurrentProfile();
    expect(result?.id).toBe('profile2');
    expect(result?.full_name).toBeUndefined();
  });

  it('does not treat a resolved auth error as an unauthenticated profile absence', async () => {
    const authError = new Error('auth unavailable');
    mockGetUser.mockResolvedValue({ data: { user: null }, error: authError });

    await expect(getCurrentProfile()).rejects.toBe(authError);
    expect(mockGet).not.toHaveBeenCalled();
  });
});
