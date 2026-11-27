import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGet = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...args: unknown[]) => mockGet(...args) },
}));

import { downloadCourseMaterial } from '@/lib/api/lms/extended';

describe('downloadCourseMaterial', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockGet.mockResolvedValue({ data: { url: 'https://signed.example/m1.pdf' } });
  });

  it('requests the server-stored download and never sends a client storage path', async () => {
    await expect(
      downloadCourseMaterial('m1', 'tenant/client-chosen.pdf'),
    ).resolves.toBe('https://signed.example/m1.pdf');

    // Single-argument GET: no params object, so no filePath query is sent.
    expect(mockGet).toHaveBeenCalledWith('/lms/materials/m1/download');
    expect(JSON.stringify(mockGet.mock.calls)).not.toContain('client-chosen');
  });
});
