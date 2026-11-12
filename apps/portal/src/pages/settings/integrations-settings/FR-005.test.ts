import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Feature 73 FR-005 (BP-BLUEPRINT-0445-001): the portal never builds a provider
 * authorization URL and never receives a provider token; connect only follows
 * the redirect the backend issues, and disconnect is an idempotent backend call.
 */

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

import {
  disconnectDelegatedConnection,
  startDelegatedConnection,
} from './integrations-settings-api';

describe('FR-005 delegated connect is backend-owned', () => {
  beforeEach(() => {
    api.post.mockReset();
  });

  it('asks the backend start route and returns only its https redirect', async () => {
    api.post.mockResolvedValue({
      data: { redirect_url: 'https://provider.example/authorize?s=1', expires_at: 'x', access_token: 'never' },
    });
    const url = await startDelegatedConnection('google_classroom', '  admin@school.example ');
    expect(api.post).toHaveBeenCalledWith('/integrations/oauth/google_classroom/start', {
      account_ref: 'admin@school.example',
    });
    expect(url).toBe('https://provider.example/authorize?s=1');
    expect(url).not.toContain('never');
  });

  it('refuses to follow a non-https or missing redirect', async () => {
    api.post.mockResolvedValue({ data: { redirect_url: 'javascript:alert(1)' } });
    await expect(startDelegatedConnection('zoom', 'a')).rejects.toThrow();
    api.post.mockResolvedValue({ data: {} });
    await expect(startDelegatedConnection('zoom', 'a')).rejects.toThrow();
  });

  it('disconnect posts to the backend with the caller-fixed idempotency key', async () => {
    api.post.mockResolvedValue({ data: { disconnected: true, decisions_invalidated: 2 } });
    const out = await disconnectDelegatedConnection('microsoft_teams', 'intent-1');
    expect(api.post).toHaveBeenCalledWith(
      '/integrations/oauth/microsoft_teams/disconnect',
      {},
      { headers: { 'Idempotency-Key': 'intent-1' } },
    );
    expect(out).toEqual({ disconnected: true, decisions_invalidated: 2 });
  });
});
