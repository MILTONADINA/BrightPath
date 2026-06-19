/**
 * Tests for lib/api/org-basics.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

const mockGetUser = vi.fn();
vi.mock('@/lib/auth/authService', () => ({
  getUser: (...args: unknown[]) => mockGetUser(...args),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import {
  getCurrentOrgBasicsUser,
  loadCountryPresets,
  getCountryPresetDetails,
  getCountryPresetWithCurrency,
  getUserProfileForOrg,
  initializeOrganization,
  getOrgBasicsOnboardingState,
} from '@/lib/api/org-basics';

describe('api/org-basics', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: {} });
    mockPost.mockResolvedValue({ data: {} });
    mockGetUser.mockResolvedValue(null);
  });

  // ---- getCurrentOrgBasicsUser ----

  it('getCurrentOrgBasicsUser delegates to getUser', async () => {
    mockGetUser.mockResolvedValue({ id: 'user1', email: 'owner@school.ke' });
    const result = await getCurrentOrgBasicsUser();
    expect(mockGetUser).toHaveBeenCalled();
    expect(result).toEqual({ id: 'user1', email: 'owner@school.ke' });
  });

  // ---- loadCountryPresets ----

  it('loadCountryPresets extracts countries from nested data wrapper', async () => {
    mockGet.mockResolvedValue({
      data: {
        success: true,
        data: [
          { id: 'ke', name: 'Kenya' },
          { id: 'ng', name: 'Nigeria' },
        ],
      },
    });
    const result = await loadCountryPresets();
    expect(mockGet).toHaveBeenCalledWith('/settings/countries');
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({ id: 'ke', name: 'Kenya' });
  });

  it('loadCountryPresets handles flat array response', async () => {
    mockGet.mockResolvedValue({
      data: [
        { id: 'gh', name: 'Ghana' },
        { id: 'tz', name: 'Tanzania' },
      ],
    });
    const result = await loadCountryPresets();
    expect(result).toHaveLength(2);
    expect(result[1].name).toBe('Tanzania');
  });

  it('loadCountryPresets returns empty array for unexpected format', async () => {
    mockGet.mockResolvedValue({ data: { success: true, data: 'not-an-array' } });
    const result = await loadCountryPresets();
    expect(result).toEqual([]);
  });

  // ---- getCountryPresetDetails ----

  it('getCountryPresetDetails returns currency string and timezone for matching preset', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [
          { id: 'ke', name: 'Kenya', currency: 'KES', timezone: 'Africa/Nairobi' },
        ],
      },
    });
    const result = await getCountryPresetDetails('ke');
    expect(result).toEqual({ currency: 'KES', timezone: 'Africa/Nairobi' });
  });

  it('getCountryPresetDetails extracts currency code from object currency', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [
          { id: 'ng', name: 'Nigeria', currency: { code: 'NGN', symbol: '₦', name: 'Naira' }, timezone: 'Africa/Lagos' },
        ],
      },
    });
    const result = await getCountryPresetDetails('ng');
    expect(result?.currency).toBe('NGN');
  });

  it('getCountryPresetDetails returns null when preset not found', async () => {
    mockGet.mockResolvedValue({ data: { data: [{ id: 'ke', name: 'Kenya' }] } });
    const result = await getCountryPresetDetails('xx');
    expect(result).toBeNull();
  });

  // ---- getCountryPresetWithCurrency ----

  it('getCountryPresetWithCurrency returns id and currency', async () => {
    mockGet.mockResolvedValue({
      data: { data: [{ id: 'gh', name: 'Ghana', currency: 'GHS', timezone: 'Africa/Accra' }] },
    });
    const result = await getCountryPresetWithCurrency('gh');
    expect(result).toEqual({ id: 'gh', currency: 'GHS' });
  });

  // ---- getUserProfileForOrg ----

  it('getUserProfileForOrg calls GET /users/me/profile', async () => {
    mockGet.mockResolvedValue({
      data: { tenant_id: 't1', full_name: 'Admin User', email: 'admin@school.ke' },
    });
    const result = await getUserProfileForOrg('user1');
    // Real route: UsersController @Get('me/profile').
    expect(mockGet).toHaveBeenCalledWith('/users/me/profile');
    expect(result?.full_name).toBe('Admin User');
  });

  // ---- initializeOrganization ----

  it('initializeOrganization posts to /organization/initialize', async () => {
    mockPost.mockResolvedValue({ data: { success: true, tenant_id: 't-new' } });
    const payload = {
      setupType: 'standalone' as const,
      orgName: 'Sunrise Academy',
      slug: 'sunrise-academy',
      countryPresetId: 'ke',
      currency: 'KES',
      timezone: 'Africa/Nairobi',
      locale: 'en-KE',
    };
    const result = await initializeOrganization(payload);
    expect(mockPost).toHaveBeenCalledWith('/organization/initialize', payload);
    expect(result.success).toBe(true);
    expect(result.tenant_id).toBe('t-new');
  });

  // ---- getOrgBasicsOnboardingState ----

  it('getOrgBasicsOnboardingState calls GET /organization/onboarding-state', async () => {
    mockGet.mockResolvedValue({
      data: { id: 'state1', metadata: { step: 2 } },
    });
    const result = await getOrgBasicsOnboardingState('user1');
    expect(mockGet).toHaveBeenCalledWith('/organization/onboarding-state');
    expect(result?.id).toBe('state1');
  });

  it('getOrgBasicsOnboardingState returns null when no state', async () => {
    mockGet.mockResolvedValue({ data: null });
    const result = await getOrgBasicsOnboardingState('user1');
    expect(result).toBeNull();
  });
});
