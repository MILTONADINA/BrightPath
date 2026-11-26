/**
 * Tests for lib/services/rpcService.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockPost = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

import {
  initializeTenantForSignup,
  initializeTenantForGroupSignup,
} from '@/lib/services/rpcService';

describe('initializeTenantForSignup', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPost.mockResolvedValue({ data: { tenantId: 'tid-1', success: true } });
  });

  it('BP-INSTITUTION-MODEL-SEMANTICS-001 carries the institution level in the request body', async () => {
    await initializeTenantForSignup({
      schoolName: 'Sunrise Academy',
      countryCode: 'KE',
      currency: 'KES',
      schoolType: 'secondary',
      institutionLevel: 'pre-primary',
      fullName: 'John Doe',
      email: 'john@sunrise.edu',
    });
    expect(mockPost.mock.calls[0][1]).toMatchObject({
      schoolType: 'secondary',
      institutionLevel: 'pre-primary',
    });
  });

  it('posts to /organization/initialize with setupType standalone', async () => {
    await initializeTenantForSignup({
      schoolName: 'Sunrise Academy',
      countryCode: 'KE',
      currency: 'KES',
      schoolType: 'secondary',
      fullName: 'John Doe',
      email: 'john@sunrise.edu',
    });

    expect(mockPost).toHaveBeenCalledWith(
      '/organization/initialize',
      expect.objectContaining({ setupType: 'standalone' }),
    );
  });

  it('generates a slug from the school name', async () => {
    await initializeTenantForSignup({
      schoolName: 'St. Mary\'s High School!',
      countryCode: 'TZ',
      currency: 'TZS',
      schoolType: 'secondary',
      fullName: 'Jane Doe',
      email: 'jane@mary.edu',
    });

    const body = mockPost.mock.calls[0][1];
    expect(body.slug).toBe("st-mary-s-high-school");
  });

  it('slug strips leading/trailing dashes', async () => {
    await initializeTenantForSignup({
      schoolName: '---Best School---',
      countryCode: 'UG',
      currency: 'UGX',
      schoolType: 'primary',
      fullName: 'A B',
      email: 'a@b.com',
    });
    const body = mockPost.mock.calls[0][1];
    expect(body.slug).not.toMatch(/^-|-$/);
    expect(body.slug).toBe('best-school');
  });

  it('passes schoolName as orgName', async () => {
    await initializeTenantForSignup({
      schoolName: 'Nairobi Academy',
      countryCode: 'KE',
      currency: 'KES',
      schoolType: 'secondary',
      fullName: 'Test User',
      email: 'test@nairobi.ac.ke',
    });
    const body = mockPost.mock.calls[0][1];
    expect(body.orgName).toBe('Nairobi Academy');
  });

  it('passes the selected school type to organization initialization', async () => {
    await initializeTenantForSignup({
      schoolName: 'Nairobi Primary',
      countryCode: 'KE',
      currency: 'KES',
      schoolType: 'primary',
      fullName: 'Test User',
      email: 'test@nairobi.ac.ke',
    });

    const body = mockPost.mock.calls[0][1];
    expect(body.schoolType).toBe('primary');
  });

  it('passes email and fullName (as principalName)', async () => {
    await initializeTenantForSignup({
      schoolName: 'School',
      countryCode: 'KE',
      currency: 'KES',
      schoolType: 'secondary',
      fullName: 'John Principal',
      email: 'john@school.ke',
    });
    const body = mockPost.mock.calls[0][1];
    expect(body.email).toBe('john@school.ke');
    expect(body.principalName).toBe('John Principal');
  });

  it('uses provided timezone', async () => {
    await initializeTenantForSignup({
      schoolName: 'Test',
      countryCode: 'KE',
      currency: 'KES',
      schoolType: 'secondary',
      fullName: 'A',
      email: 'a@b.com',
      timezone: 'Africa/Nairobi',
    });
    const body = mockPost.mock.calls[0][1];
    expect(body.timezone).toBe('Africa/Nairobi');
  });

  it('falls back to system timezone when not provided', async () => {
    await initializeTenantForSignup({
      schoolName: 'Test',
      countryCode: 'KE',
      currency: 'KES',
      schoolType: 'secondary',
      fullName: 'A',
      email: 'a@b.com',
    });
    const body = mockPost.mock.calls[0][1];
    expect(typeof body.timezone).toBe('string');
    expect(body.timezone.length).toBeGreaterThan(0);
  });

  it('returns the backend response data', async () => {
    mockPost.mockResolvedValue({ data: { tenantId: 'tid-123' } });
    const result = await initializeTenantForSignup({
      schoolName: 'Test',
      countryCode: 'KE',
      currency: 'KES',
      schoolType: 'secondary',
      fullName: 'A',
      email: 'a@b.com',
    });
    expect(result).toEqual({ tenantId: 'tid-123' });
  });
});

describe('initializeTenantForGroupSignup', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPost.mockResolvedValue({ data: { tenantId: 'gid-1' } });
  });

  it('posts with setupType group', async () => {
    await initializeTenantForGroupSignup({
      organizationName: 'ABC Group',
      countryCode: 'KE',
      currency: 'KES',
      fullName: 'Group Owner',
      email: 'owner@abc.com',
    });

    const body = mockPost.mock.calls[0][1];
    expect(body.setupType).toBe('group');
    expect(body.orgName).toBe('ABC Group');
  });

  it('generates slug from organization name', async () => {
    await initializeTenantForGroupSignup({
      organizationName: 'East Africa Schools Group',
      countryCode: 'KE',
      currency: 'KES',
      fullName: 'CEO',
      email: 'ceo@easg.com',
    });
    const body = mockPost.mock.calls[0][1];
    expect(body.slug).toBe('east-africa-schools-group');
  });

  it('passes principalName and email', async () => {
    await initializeTenantForGroupSignup({
      organizationName: 'Group',
      countryCode: 'NG',
      currency: 'NGN',
      fullName: 'Dr. Okafor',
      email: 'okafor@group.com',
    });
    const body = mockPost.mock.calls[0][1];
    expect(body.principalName).toBe('Dr. Okafor');
    expect(body.email).toBe('okafor@group.com');
  });
});
