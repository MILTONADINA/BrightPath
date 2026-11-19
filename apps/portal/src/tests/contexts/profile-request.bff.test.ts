import { describe, expect, it, vi } from 'vitest';
const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get } }));
import { fetchProfileForUser, ProfileIdentityMismatchError } from '@/contexts/profile-request';

describe('profile reads use the canonical cookie API', () => {
  it('ignores a legacy event token without creating a bearer fetch', async () => {
    const directFetch = vi.spyOn(globalThis, 'fetch');
    get.mockResolvedValueOnce({ data: { id: 'user-a' } });
    await expect(fetchProfileForUser('user-a', 'seeded-provider-canary')).resolves.toEqual({ id: 'user-a' });
    expect(get).toHaveBeenCalledWith('/users/me/profile');
    expect(directFetch).not.toHaveBeenCalled();
    directFetch.mockRestore();
  });
  it('still rejects a profile for another identity', async () => {
    get.mockResolvedValueOnce({ data: { id: 'user-b' } });
    await expect(fetchProfileForUser('user-a')).rejects.toBeInstanceOf(ProfileIdentityMismatchError);
  });
});
