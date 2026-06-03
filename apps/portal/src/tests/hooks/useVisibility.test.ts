import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

vi.mock('@/lib/rbac/visibility', () => ({
  hasSchoolContext: vi.fn().mockReturnValue(true),
  hasTenantContext: vi.fn().mockReturnValue(true),
  hasOrganizationContext: vi.fn().mockReturnValue(false),
  hasPlatformContext: vi.fn().mockReturnValue(false),
  getVisibilityFlags: vi.fn().mockReturnValue({
    showSchoolFeatures: true,
    showTenantFeatures: true,
    showOrgFeatures: false,
    showPlatformFeatures: false,
  }),
  getDefaultRedirectPath: vi.fn().mockReturnValue('/portal/dashboard'),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
    roles: [{ role: 'school_admin' }],
    hasRole: () => true,
  }),
}));

import { useVisibility } from '@/hooks/useVisibility';

describe('useVisibility', () => {
  it('returns expected shape', () => {
    const { result } = renderHook(() => useVisibility());
    expect(result.current).toHaveProperty('hasSchoolContext');
    expect(result.current).toHaveProperty('hasTenantContext');
    expect(result.current).toHaveProperty('hasOrganizationContext');
    expect(result.current).toHaveProperty('hasPlatformContext');
    expect(result.current).toHaveProperty('visibilityFlags');
    expect(result.current).toHaveProperty('defaultRedirectPath');
  });

  it('hasSchoolContext returns mocked value', () => {
    const { result } = renderHook(() => useVisibility());
    expect(result.current.hasSchoolContext).toBe(true);
  });

  it('hasTenantContext returns mocked value', () => {
    const { result } = renderHook(() => useVisibility());
    expect(result.current.hasTenantContext).toBe(true);
  });

  it('hasOrganizationContext returns mocked value', () => {
    const { result } = renderHook(() => useVisibility());
    expect(result.current.hasOrganizationContext).toBe(false);
  });

  it('hasPlatformContext returns mocked value', () => {
    const { result } = renderHook(() => useVisibility());
    expect(result.current.hasPlatformContext).toBe(false);
  });

  it('defaultRedirectPath is a string', () => {
    const { result } = renderHook(() => useVisibility());
    expect(typeof result.current.defaultRedirectPath).toBe('string');
  });

  it('visibilityFlags is an object', () => {
    const { result } = renderHook(() => useVisibility());
    expect(typeof result.current.visibilityFlags).toBe('object');
  });
});
