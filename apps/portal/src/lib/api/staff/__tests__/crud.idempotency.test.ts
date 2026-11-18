import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockPost = vi.fn();
const mockPatch = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    get: vi.fn(),
    delete: vi.fn(),
  },
}));

import { createStaff, updateStaff } from '../crud';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const input = { fullName: 'Jane', email: 'j@x.test', role: 'teacher', hireDate: '2026-01-01' };

describe('staff writes carry the required Idempotency-Key (INV-CONTRACT-032 B8)', () => {
  beforeEach(() => {
    mockPost.mockReset().mockResolvedValue({ data: { id: 's1', user_id: 'u1' } });
    mockPatch.mockReset().mockResolvedValue({ data: {} });
  });

  it('createStaff sends a fresh UUID key by default', async () => {
    await createStaff(input);
    const [path, body, config] = mockPost.mock.calls[0];
    expect(path).toBe('/staff');
    expect(body).toEqual(input);
    expect(config.headers['Idempotency-Key']).toMatch(UUID);
  });

  it('createStaff reuses a caller-supplied key for a retried intent', async () => {
    await createStaff(input, 'k-1');
    expect(mockPost.mock.calls[0][2].headers['Idempotency-Key']).toBe('k-1');
  });

  it('updateStaff sends the key on PATCH /staff/:id', async () => {
    await updateStaff('s1', { designation: 'HOD' } as never);
    const [path, , config] = mockPatch.mock.calls[0];
    expect(path).toBe('/staff/s1');
    expect(config.headers['Idempotency-Key']).toMatch(UUID);
  });
});
