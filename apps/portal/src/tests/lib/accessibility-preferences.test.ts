import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    put: vi.fn(),
  },
}));

import { backendApi } from '@/lib/api/backendApi';
import {
  fetchAccessibilityPreferences,
  upsertAccessibilityPreferences,
} from '@/lib/api/accessibility-preferences';

const mockGet = vi.mocked(backendApi.get);
const mockPost = vi.mocked(backendApi.post);

describe('accessibility preferences API (shell-safe module)', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
  });

  it('fetches the signed-in person preferences with GET /users/accessibility', async () => {
    const prefs = {
      high_contrast: true,
      reduce_motion: false,
      large_text: false,
      screen_reader_optimized: false,
    };
    mockGet.mockResolvedValue({ data: prefs } as never);
    const result = await fetchAccessibilityPreferences();
    expect(mockGet).toHaveBeenCalledWith('/users/accessibility');
    expect(result).toEqual(prefs);
  });

  it('saves preferences with POST /users/accessibility and the same body', async () => {
    const prefs = { high_contrast: true };
    const saved = {
      ...prefs,
      reduce_motion: false,
      large_text: false,
      screen_reader_optimized: false,
    };
    mockPost.mockResolvedValue({ data: saved } as never);
    const result = await upsertAccessibilityPreferences(prefs);
    expect(mockPost).toHaveBeenCalledWith('/users/accessibility', prefs);
    expect(result).toEqual(saved);
  });

  it('propagates fetch errors instead of fabricating default preferences', async () => {
    mockGet.mockRejectedValue(new Error('Not found'));
    await expect(fetchAccessibilityPreferences()).rejects.toThrow('Not found');
  });
});
