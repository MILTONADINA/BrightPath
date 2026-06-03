import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';

vi.mock('react-router-dom', () => ({
  useLocation: vi.fn().mockReturnValue({ pathname: '/portal/dashboard' }),
}));

vi.mock('@/lib/analytics', () => ({
  Analytics: {
    trackEvent: vi.fn().mockResolvedValue(undefined),
  },
}));

import { useAnalyticsTracking } from '@/hooks/useAnalyticsTracking';
import { Analytics } from '@/lib/analytics';

// Pure hook — no QueryClientProvider needed

beforeEach(() => {
  vi.mocked(Analytics.trackEvent).mockClear();
});

describe('useAnalyticsTracking', () => {
  it('returns tracking helpers', () => {
    const { result } = renderHook(() => useAnalyticsTracking());
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('trackAction');
    expect(result.current).toHaveProperty('trackError');
    expect(result.current).toHaveProperty('trackPerformance');
  });

  it('trackAction is a function', () => {
    const { result } = renderHook(() => useAnalyticsTracking());
    expect(typeof result.current.trackAction).toBe('function');
  });

  it('trackError is a function', () => {
    const { result } = renderHook(() => useAnalyticsTracking());
    expect(typeof result.current.trackError).toBe('function');
  });

  it('trackPerformance is a function', () => {
    const { result } = renderHook(() => useAnalyticsTracking());
    expect(typeof result.current.trackPerformance).toBe('function');
  });

  it('trackAction calls Analytics.trackEvent with action prefix', () => {
    const { result } = renderHook(() => useAnalyticsTracking());
    result.current.trackAction('button_click', { label: 'save' });
    expect(Analytics.trackEvent).toHaveBeenCalledWith('action.button_click', { label: 'save' });
  });

  it('trackError calls Analytics.trackEvent with error prefix', () => {
    const { result } = renderHook(() => useAnalyticsTracking());
    result.current.trackError('Something went wrong');
    expect(Analytics.trackEvent).toHaveBeenCalledWith('error.occurred', {
      error: 'Something went wrong',
    });
  });

  it('trackPerformance calls Analytics.trackEvent with performance prefix', () => {
    const { result } = renderHook(() => useAnalyticsTracking());
    result.current.trackPerformance('page_load', 123);
    expect(Analytics.trackEvent).toHaveBeenCalledWith('performance.metric', {
      metric: 'page_load',
      value: 123,
    });
  });
});
