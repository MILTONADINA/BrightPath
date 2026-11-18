/**
 * Tests for lib/api/consent.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

import {
  getCurrentUserForConsent,
  loadUserConsents,
  updateExistingConsent,
  createConsent,
  requestDataExport,
  requestDataErasure,
} from '@/lib/api/consent';

describe('api/consent', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: null });
    mockPost.mockResolvedValue({ data: {} });
    mockPatch.mockResolvedValue({});
  });

  // ---- User Context ----

  it('getCurrentUserForConsent calls GET /users/me/profile', async () => {
    mockGet.mockResolvedValue({ data: { id: 'u1', email: 'user@test.com' } });
    const result = await getCurrentUserForConsent();
    expect(mockGet).toHaveBeenCalledWith('/users/me/profile');
    expect(result!.id).toBe('u1');
    expect(result!.email).toBe('user@test.com');
  });

  it('getCurrentUserForConsent returns null on error', async () => {
    mockGet.mockRejectedValue(new Error('Unauthorized'));
    const result = await getCurrentUserForConsent();
    expect(result).toBeNull();
  });

  // ---- Consent Operations ----

  it('loadUserConsents calls GET /gdpr/consents/:userId', async () => {
    mockGet.mockResolvedValue({
      data: [
        { id: 'c1', consent_type: 'marketing', granted: true, granted_at: '2026-01-01T00:00:00Z', legal_basis: 'consent', version: 1 },
        { id: 'c2', consent_type: 'analytics', granted: false, granted_at: null, legal_basis: 'consent', version: 1 },
      ],
    });
    const result = await loadUserConsents('u1');
    expect(mockGet).toHaveBeenCalledWith('/gdpr/consents/u1');
    expect(result).toHaveLength(2);
    expect(result[0].consent_type).toBe('marketing');
    expect(result[0].granted).toBe(true);
    expect(result[1].granted).toBe(false);
  });

  it('loadUserConsents returns empty array when data is falsy', async () => {
    mockGet.mockResolvedValue({ data: null });
    const result = await loadUserConsents('u1');
    expect(result).toEqual([]);
  });

  it('updateExistingConsent calls PATCH /gdpr/consents/:consentId', async () => {
    mockPatch.mockResolvedValue({});
    await updateExistingConsent('c1', true);
    expect(mockPatch).toHaveBeenCalledWith('/gdpr/consents/c1', { granted: true });
  });

  it('updateExistingConsent can revoke consent', async () => {
    mockPatch.mockResolvedValue({});
    await updateExistingConsent('c1', false);
    expect(mockPatch).toHaveBeenCalledWith('/gdpr/consents/c1', { granted: false });
  });

  it('createConsent calls POST /gdpr/consents', async () => {
    mockPost.mockResolvedValue({ data: {} });
    await createConsent('u1', 'marketing', true);
    expect(mockPost).toHaveBeenCalledWith('/gdpr/consents', {
      userId: 'u1',
      consentType: 'marketing',
      granted: true,
    });
  });

  // ---- Data Rights ----

  it('requestDataExport calls POST /gdpr/data-export', async () => {
    mockPost.mockResolvedValue({});
    await requestDataExport('u1');
    expect(mockPost).toHaveBeenCalledWith('/gdpr/data-export', { userId: 'u1', format: 'json' });
  });

  it('DEC-ERASURE requestDataErasure asks through the self-service review route, never the admin execution route', async () => {
    mockPost.mockResolvedValue({});
    await requestDataErasure('No longer a customer');
    expect(mockPost).toHaveBeenCalledWith('/gdpr/me/data-erasure', {
      reason: 'No longer a customer',
    });
    expect(mockPost).not.toHaveBeenCalledWith('/gdpr/data-erasure', expect.anything());
  });

  it('DEC-ERASURE requestDataErasure accepts null reason and sends no subject id', async () => {
    mockPost.mockResolvedValue({});
    await requestDataErasure(null);
    expect(mockPost).toHaveBeenCalledWith('/gdpr/me/data-erasure', { reason: null });
  });
});
