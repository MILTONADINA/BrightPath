import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

interface FakeQuotaStatus {
  allowed: boolean;
  unlimited: boolean;
  current: number;
  limit: number | undefined;
  percentUsed: number;
  reason: string | null;
  period_end?: string;
}

const DEFAULT_STATUS: FakeQuotaStatus = {
  allowed: true,
  unlimited: false,
  current: 40,
  limit: 100,
  percentUsed: 40,
  reason: null,
  period_end: undefined,
};

// Mutable so a test can drive the REAL useQuota -> useQuotaWarning chain to a
// chosen usage level instead of asserting the pre-resolution null branch.
// vi.mock factories are hoisted above the imports, so this must be too.
const quotaState = vi.hoisted(() => ({
  status: {
    allowed: true,
    unlimited: false,
    current: 40,
    limit: 100 as number | undefined,
    percentUsed: 40,
    reason: null as string | null,
    period_end: undefined as string | undefined,
  },
  usage: 40,
}));

// Mock the quota service used by useQuota (which useQuotaWarning wraps)
vi.mock('@/lib/entitlements/quotaService', () => ({
  checkQuotaAvailable: vi.fn(async () => ({ ...quotaState.status })),
  getCurrentUsage: vi.fn(async () => quotaState.usage),
  checkAndIncrementQuota: vi.fn(async () => ({ ...quotaState.status })),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    user: { id: 'u1' },
  }),
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

import { useQuotaWarning } from '@/hooks/useQuotaWarning';

// One QueryClient per TEST, not one per RENDER: a client rebuilt on every
// render throws its cache away each time the hook re-renders, so a resolved
// query could never be observed and every assertion would see the null branch.
const makeWrapper = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: qc }, children);
};

/** Render the hook and wait for the real react-query fetch to land. */
async function renderResolved(counterKey = 'max_students', label?: string) {
  const { result } = renderHook(() => useQuotaWarning(counterKey, label), {
    wrapper: makeWrapper(),
  });
  await waitFor(() => {
    expect(result.current.status).not.toBeNull();
  });
  return result;
}

beforeEach(() => {
  quotaState.status = { ...DEFAULT_STATUS };
  quotaState.usage = DEFAULT_STATUS.current;
});

describe('useQuotaWarning', () => {
  it('returns all expected fields', () => {
    const { result } = renderHook(() => useQuotaWarning('max_students'), {
      wrapper: makeWrapper(),
    });
    expect(result.current).toHaveProperty('status');
    expect(result.current).toHaveProperty('currentUsage');
    expect(result.current).toHaveProperty('limit');
    expect(result.current).toHaveProperty('percentUsed');
    expect(result.current).toHaveProperty('isAtLimit');
    expect(result.current).toHaveProperty('isAtWarning95');
    expect(result.current).toHaveProperty('isAtWarning80');
    expect(result.current).toHaveProperty('shouldShowWarning');
    expect(result.current).toHaveProperty('warningLevel');
    expect(result.current).toHaveProperty('remaining');
  });

  it('returns none warningLevel and no warning when status is null', () => {
    const { result } = renderHook(() => useQuotaWarning('max_students'), {
      wrapper: makeWrapper(),
    });
    // Before queries resolve, status is null → unlimited branch → no warning
    expect(result.current.shouldShowWarning).toBe(false);
    expect(result.current.warningLevel).toBe('none');
  });

  it('returns no warning below 80% threshold', async () => {
    // Resolved, not pre-resolution: 40/100 really flows through the useMemo.
    const result = await renderResolved();
    expect(result.current.percentUsed).toBe(40);
    expect(result.current.isAtWarning80).toBe(false);
    expect(result.current.isAtWarning95).toBe(false);
    expect(result.current.isAtLimit).toBe(false);
    expect(result.current.shouldShowWarning).toBe(false);
    expect(result.current.warningLevel).toBe('none');
    expect(result.current.remaining).toBe(60);
  });

  it('keeps remaining unknown when status has not resolved', () => {
    const { result } = renderHook(() => useQuotaWarning('max_students'), {
      wrapper: makeWrapper(),
    });
    expect(result.current.remaining).toBeNull();
  });

  it('accepts optional label parameter', () => {
    const { result } = renderHook(() => useQuotaWarning('max_students', 'Students'), {
      wrapper: makeWrapper(),
    });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('warningLevel');
  });

  it('uses the authoritative service period_end as the reset boundary', async () => {
    quotaState.status = {
      ...DEFAULT_STATUS,
      period_end: '2026-09-01T03:00:00.000Z',
    };
    const result = await renderResolved('sms_messages');
    expect(result.current.resetDate).toBe('2026-09-01T03:00:00.000Z');
  });
});

describe('useQuotaWarning — warning level thresholds', () => {
  it('computes warningLevel=info at 80% usage', async () => {
    quotaState.status = { ...DEFAULT_STATUS, current: 82, percentUsed: 82 };
    quotaState.usage = 82;

    const result = await renderResolved();

    expect(result.current.percentUsed).toBe(82);
    expect(result.current.isAtWarning80).toBe(true);
    expect(result.current.isAtWarning95).toBe(false);
    expect(result.current.isAtLimit).toBe(false);
    expect(result.current.warningLevel).toBe('info');
    expect(result.current.shouldShowWarning).toBe(true);
    expect(result.current.remaining).toBe(18);
  });

  // The exact boundary is the whole point of a threshold: 79 must stay silent
  // and 80 must warn. A test that only probes 40 and 82 cannot tell >= 80 from
  // >= 75 or > 80.
  const THRESHOLD_CASES: Array<{
    current: number;
    level: 'none' | 'info' | 'warning' | 'error';
    warn80: boolean;
    warn95: boolean;
    atLimit: boolean;
  }> = [
    { current: 79, level: 'none', warn80: false, warn95: false, atLimit: false },
    { current: 80, level: 'info', warn80: true, warn95: false, atLimit: false },
    { current: 94, level: 'info', warn80: true, warn95: false, atLimit: false },
    { current: 95, level: 'warning', warn80: false, warn95: true, atLimit: false },
    { current: 99, level: 'warning', warn80: false, warn95: true, atLimit: false },
    { current: 100, level: 'error', warn80: false, warn95: false, atLimit: true },
  ];

  it.each(THRESHOLD_CASES)(
    '$current/100 used -> warningLevel $level',
    async ({ current, level, warn80, warn95, atLimit }) => {
      quotaState.status = { ...DEFAULT_STATUS, current, percentUsed: current };
      quotaState.usage = current;

      const result = await renderResolved();

      expect(result.current.percentUsed).toBe(current);
      expect(result.current.isAtWarning80).toBe(warn80);
      expect(result.current.isAtWarning95).toBe(warn95);
      expect(result.current.isAtLimit).toBe(atLimit);
      expect(result.current.warningLevel).toBe(level);
      expect(result.current.shouldShowWarning).toBe(level !== 'none');
    }
  );

  it('reports error level when the service says the quota is exhausted', async () => {
    quotaState.status = {
      ...DEFAULT_STATUS,
      allowed: false,
      current: 90,
      percentUsed: 90,
      reason: 'Limit reached',
    };
    quotaState.usage = 90;

    const result = await renderResolved();

    expect(result.current.isAtLimit).toBe(true);
    expect(result.current.isAtWarning80).toBe(false);
    expect(result.current.isAtWarning95).toBe(false);
    expect(result.current.warningLevel).toBe('error');
    expect(result.current.shouldShowWarning).toBe(true);
  });

  it('never warns on an unlimited plan, however high usage climbs', async () => {
    quotaState.status = {
      ...DEFAULT_STATUS,
      unlimited: true,
      current: 5000,
      limit: undefined,
      percentUsed: 0,
    };
    quotaState.usage = 5000;

    const { result } = renderHook(() => useQuotaWarning('max_students'), {
      wrapper: makeWrapper(),
    });
    await waitFor(() => {
      expect(result.current.status).not.toBeNull();
    });

    expect(result.current.warningLevel).toBe('none');
    expect(result.current.shouldShowWarning).toBe(false);
    expect(result.current.remaining).toBeNull();
  });

  it('warningLevel values are constrained to valid set', () => {
    const { result } = renderHook(() => useQuotaWarning('max_students'), {
      wrapper: makeWrapper(),
    });
    expect(['none', 'info', 'warning', 'error']).toContain(result.current.warningLevel);
  });
});
