import { beforeEach, describe, expect, it, vi } from 'vitest';

const { get, post } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
}));

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get, post },
}));

import {
  fetchUserConsents,
  recordConsent,
  recordConsents,
} from '@/lib/api/userConsents';

const privacy = {
  purpose: 'privacy_policy' as const,
  version: '2026-05-29',
  accepted: true,
};

describe('userConsents canonical API boundary', () => {
  beforeEach(() => vi.clearAllMocks());

  it('loads only the authenticated user history endpoint', async () => {
    get.mockResolvedValueOnce({ data: [{ id: 'row-1' }] });
    await expect(fetchUserConsents()).resolves.toEqual([{ id: 'row-1' }]);
    expect(get).toHaveBeenCalledWith('/consents/history');
  });

  it('does not send user, tenant or IP authority with a decision', async () => {
    post.mockResolvedValueOnce({ data: [{ id: 'row-1' }] });
    await recordConsent(privacy);
    expect(post).toHaveBeenCalledWith('/consents/history', {
      consents: [privacy],
    });
    expect(post.mock.calls[0][1]).not.toHaveProperty('userId');
    expect(post.mock.calls[0][1]).not.toHaveProperty('tenantId');
    expect(post.mock.calls[0][1]).not.toHaveProperty('ip');
  });

  it('records a signup batch in one backend request', async () => {
    post.mockResolvedValueOnce({ data: [] });
    const terms = {
      purpose: 'terms_of_service' as const,
      version: '2026-05-29',
      accepted: true,
    };
    await recordConsents([privacy, terms]);
    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith('/consents/history', {
      consents: [privacy, terms],
    });
  });

  it('fails closed when a single-record response is empty', async () => {
    post.mockResolvedValueOnce({ data: [] });
    await expect(recordConsent(privacy)).rejects.toThrow(
      'Failed to record consent',
    );
  });
});
