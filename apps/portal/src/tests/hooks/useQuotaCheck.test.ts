import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

// Mutable so a test can take the tenant away and exercise the real guard in
// useQuotaCheck (`if (!profile?.tenant_id) throw`). A vi.mock factory is
// hoisted above the imports, so the state it closes over must be hoisted too.
const authState = vi.hoisted(() => ({
  profile: { id: 'u1', tenant_id: 't1' } as { id: string; tenant_id?: string } | null,
  user: { id: 'u1' } as { id: string } | null,
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => authState,
}));

vi.mock('@/lib/entitlements/quotaService', () => ({
  checkQuotaAvailable: vi.fn().mockResolvedValue({
    allowed: true,
    unlimited: false,
    current: 3,
    limit: 50,
    percentUsed: 6,
    reason: null,
  }),
  incrementUsage: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import { useQuotaCheck, QUOTA_KEYS } from '@/hooks/useQuotaCheck';
import { checkQuotaAvailable, incrementUsage } from '@/lib/entitlements/quotaService';

describe('useQuotaCheck', () => {
  beforeEach(() => {
    authState.profile = { id: 'u1', tenant_id: 't1' };
    authState.user = { id: 'u1' };
  });

  it('returns correct shape', () => {
    const { result } = renderHook(() => useQuotaCheck());
    expect(result.current).toHaveProperty('checkQuota');
    expect(result.current).toHaveProperty('checkAndIncrement');
    expect(result.current).toHaveProperty('isChecking');
  });

  it('isChecking starts as false', () => {
    const { result } = renderHook(() => useQuotaCheck());
    expect(result.current.isChecking).toBe(false);
  });

  it('checkQuota calls checkQuotaAvailable with correct args', async () => {
    const { result } = renderHook(() => useQuotaCheck());
    await act(async () => {
      await result.current.checkQuota('max_students', 1);
    });
    expect(checkQuotaAvailable).toHaveBeenCalledWith('t1', 'max_students', 1);
  });

  it('checkQuota returns quota status object', async () => {
    const { result } = renderHook(() => useQuotaCheck());
    let status: Awaited<ReturnType<typeof result.current.checkQuota>> | undefined;
    await act(async () => {
      status = await result.current.checkQuota('max_students');
    });
    expect(status).toHaveProperty('allowed', true);
  });

  it('checkAndIncrement calls incrementUsage when allowed and not unlimited', async () => {
    const { result } = renderHook(() => useQuotaCheck());
    await act(async () => {
      await result.current.checkAndIncrement('max_students', 1);
    });
    expect(incrementUsage).toHaveBeenCalledWith('t1', 'max_students', 1);
  });

  it('checkAndIncrement returns true when quota is available', async () => {
    const { result } = renderHook(() => useQuotaCheck());
    let allowed: boolean | undefined;
    await act(async () => {
      allowed = await result.current.checkAndIncrement('max_students');
    });
    expect(allowed).toBe(true);
  });

  it('checkAndIncrement returns false when quota is exceeded', async () => {
    vi.mocked(checkQuotaAvailable).mockResolvedValueOnce({
      allowed: false,
      unlimited: false,
      current: 50,
      limit: 50,
      percentUsed: 100,
      reason: 'Limit reached',
    });
    vi.mocked(incrementUsage).mockClear();
    const { result } = renderHook(() => useQuotaCheck());
    let allowed: boolean | undefined;
    await act(async () => {
      allowed = await result.current.checkAndIncrement('max_students', 1, { showToast: false });
    });
    expect(allowed).toBe(false);
    expect(incrementUsage).not.toHaveBeenCalled();
  });

  it('does not call incrementUsage when quota is unlimited', async () => {
    vi.mocked(checkQuotaAvailable).mockResolvedValueOnce({
      allowed: true,
      unlimited: true,
      current: 0,
      limit: undefined,
      percentUsed: 0,
      reason: null,
    });
    vi.mocked(incrementUsage).mockClear();
    const { result } = renderHook(() => useQuotaCheck());
    await act(async () => {
      await result.current.checkAndIncrement('max_students');
    });
    expect(incrementUsage).not.toHaveBeenCalled();
  });

  it('throws when profile is not available', async () => {
    authState.profile = null;
    vi.mocked(checkQuotaAvailable).mockClear();
    vi.mocked(incrementUsage).mockClear();
    const { result } = renderHook(() => useQuotaCheck());

    await expect(result.current.checkQuota('max_students')).rejects.toThrow(
      'User not authenticated'
    );
    expect(checkQuotaAvailable).not.toHaveBeenCalled();
    expect(result.current.isChecking).toBe(false);
  });

  it('throws when the profile carries no tenant_id (tenant guard)', async () => {
    // A signed-in user with no tenant must NEVER reach the quota service:
    // checkQuotaAvailable is the call that scopes usage to a tenant, and
    // calling it with undefined would read/charge the wrong tenant's counter.
    authState.profile = { id: 'u1' };
    vi.mocked(checkQuotaAvailable).mockClear();
    vi.mocked(incrementUsage).mockClear();
    const { result } = renderHook(() => useQuotaCheck());

    await expect(result.current.checkQuota('max_students')).rejects.toThrow(
      'User not authenticated'
    );
    expect(checkQuotaAvailable).not.toHaveBeenCalled();
    expect(incrementUsage).not.toHaveBeenCalled();
  });

  it('checkAndIncrement propagates the tenant guard and never increments', async () => {
    authState.profile = null;
    vi.mocked(checkQuotaAvailable).mockClear();
    vi.mocked(incrementUsage).mockClear();
    const { result } = renderHook(() => useQuotaCheck());

    await expect(
      result.current.checkAndIncrement('max_students', 1, { showToast: false })
    ).rejects.toThrow('User not authenticated');
    expect(incrementUsage).not.toHaveBeenCalled();
  });

  it('scopes every quota call to the caller tenant, not another tenant', async () => {
    authState.profile = { id: 'u2', tenant_id: 't2' };
    vi.mocked(checkQuotaAvailable).mockClear();
    vi.mocked(incrementUsage).mockClear();
    const { result } = renderHook(() => useQuotaCheck());

    await act(async () => {
      await result.current.checkAndIncrement('max_students', 2);
    });

    expect(checkQuotaAvailable).toHaveBeenCalledWith('t2', 'max_students', 2);
    expect(incrementUsage).toHaveBeenCalledWith('t2', 'max_students', 2);
  });
});

describe('QUOTA_KEYS', () => {
  it('exports all expected keys', () => {
    expect(QUOTA_KEYS).toHaveProperty('MAX_STUDENTS', 'max_students');
    expect(QUOTA_KEYS).toHaveProperty('MAX_STAFF', 'max_staff');
    expect(QUOTA_KEYS).toHaveProperty('MAX_CLASSES', 'max_classes');
    expect(QUOTA_KEYS).toHaveProperty('SMS_MESSAGES', 'sms_messages');
    expect(QUOTA_KEYS).toHaveProperty('STORAGE_GB', 'storage_gb');
    expect(QUOTA_KEYS).toHaveProperty('API_CALLS', 'api_calls');
    expect(QUOTA_KEYS).toHaveProperty('EMAIL_SENDS', 'email_sends');
    expect(QUOTA_KEYS).toHaveProperty('WHATSAPP_MESSAGES', 'whatsapp_messages');
    expect(QUOTA_KEYS).toHaveProperty('BULK_IMPORTS', 'bulk_imports');
    expect(QUOTA_KEYS).toHaveProperty('REPORTS_GENERATED', 'reports_generated');
  });
});
