import { describe, expect, it, vi } from 'vitest';
const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get } }));
import { fetchProfileForUser } from '@/contexts/profile-request';

// INV-TENANCY-031: GET /users/me/profile returns organization_id and no
// school_id (PROFILE_APPLIED_SELECT). Portal code gating school-scoped
// queries on profile.school_id must still see the school.
const ORG = '5e1f0002-0000-4000-8000-000000000001';

describe('INV-TENANCY-031 the BFF profile carries the school scope', () => {
  it('derives school_id from the canonical organization_id when the response omits it', async () => {
    get.mockResolvedValueOnce({ data: { id: 'user-a', tenant_id: 't', organization_id: ORG } });
    const profile = await fetchProfileForUser('user-a');
    expect(profile?.school_id).toBe(ORG);
    expect(profile?.organization_id).toBe(ORG);
  });

  it('prefers the canonical organization_id over a stale legacy school_id', async () => {
    get.mockResolvedValueOnce({ data: { id: 'user-a', organization_id: ORG, school_id: 'stale-school' } });
    expect((await fetchProfileForUser('user-a'))?.school_id).toBe(ORG);
  });

  it('leaves a profile with no organisation unchanged', async () => {
    get.mockResolvedValueOnce({ data: { id: 'user-a', tenant_id: null } });
    expect(await fetchProfileForUser('user-a')).toEqual({ id: 'user-a', tenant_id: null });
  });
});
