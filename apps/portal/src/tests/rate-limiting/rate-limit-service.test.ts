import { describe, it, expect, vi, beforeEach } from 'vitest';
import { checkRateLimit, recordUsage, getUsageStats } from '@/lib/rate-limiting/rateLimitService';

// Mock backendApi
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    post: vi.fn(),
    get: vi.fn()
  }
}));

// Mock Supabase client for auth
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      getUser: vi.fn()
    }
  }
}));

describe('Rate Limiting Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('checkRateLimit', () => {
    it('should allow operation when quota is available', async () => {
      const { supabase } = await import('@/integrations/supabase/client');
      const { backendApi } = await import('@/lib/api/backendApi');

      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: { id: 'user-123' } },
        error: null
      } as never);

      vi.mocked(backendApi.post).mockResolvedValue({
        data: {
          allowed: true,
          limit: 100,
          available: 50
        }
      });

      const result = await checkRateLimit('bulk_import', 10);

      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(50);
      expect(result.limit).toBe(100);
    });

    it('should deny operation when quota is exceeded', async () => {
      const { supabase } = await import('@/integrations/supabase/client');
      const { backendApi } = await import('@/lib/api/backendApi');

      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: { id: 'user-123' } },
        error: null
      } as never);

      vi.mocked(backendApi.post).mockResolvedValue({
        data: {
          allowed: false,
          limit: 100,
          available: 0,
          reason: 'Quota exceeded for bulk_import'
        }
      });

      const result = await checkRateLimit('bulk_import', 10);

      expect(result.allowed).toBe(false);
      expect(result.message).toContain('Quota exceeded');
    });

    it('should fail open when quota check errors', async () => {
      const { supabase } = await import('@/integrations/supabase/client');
      const { backendApi } = await import('@/lib/api/backendApi');

      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: { id: 'user-123' } },
        error: null
      } as never);

      vi.mocked(backendApi.post).mockRejectedValue(new Error('API error'));

      const result = await checkRateLimit('bulk_import', 10);

      // Should allow operation when check fails
      expect(result.allowed).toBe(true);
    });

    it('should deny when user is not authenticated', async () => {
      const { supabase } = await import('@/integrations/supabase/client');
      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: null },
        error: null
      } as never);

      const result = await checkRateLimit('invite_send', 1);

      expect(result.allowed).toBe(false);
      expect(result.message).toBe('Not authenticated');
    });
  });

  describe('recordUsage', () => {
    it('should record usage successfully', async () => {
      const { supabase } = await import('@/integrations/supabase/client');
      const { backendApi } = await import('@/lib/api/backendApi');

      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: { id: 'user-123' } },
        error: null
      } as never);

      vi.mocked(backendApi.post).mockResolvedValue({ data: null });

      await recordUsage('export', 1);

      expect(backendApi.post).toHaveBeenCalledWith('/billing/usage/record', {
        operation: 'export',
        count: 1
      });
    });

    it('should not throw when recording fails', async () => {
      const { supabase } = await import('@/integrations/supabase/client');
      const { backendApi } = await import('@/lib/api/backendApi');

      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: { id: 'user-123' } },
        error: null
      } as never);

      vi.mocked(backendApi.post).mockRejectedValue(new Error('API error'));

      // Should not throw
      await expect(recordUsage('export', 1)).resolves.toBeUndefined();
    });
  });

  describe('getUsageStats', () => {
    it('should return usage statistics', async () => {
      const { supabase } = await import('@/integrations/supabase/client');
      const { backendApi } = await import('@/lib/api/backendApi');

      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: { id: 'user-123' } },
        error: null
      } as never);

      vi.mocked(backendApi.get).mockResolvedValue({
        data: {
          limit: 100,
          current: 75,
          percent_used: 75,
          unlimited: false
        }
      });

      const stats = await getUsageStats('bulk_import');

      expect(stats.current).toBe(75);
      expect(stats.limit).toBe(100);
      expect(stats.percentUsed).toBe(75);
      expect(stats.unlimited).toBe(false);
    });

    it('should handle unlimited quota', async () => {
      const { supabase } = await import('@/integrations/supabase/client');
      const { backendApi } = await import('@/lib/api/backendApi');

      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: { id: 'user-123' } },
        error: null
      } as never);

      // When backend returns null data, it means unlimited
      vi.mocked(backendApi.get).mockResolvedValue({
        data: null
      });

      const stats = await getUsageStats('export');

      expect(stats.unlimited).toBe(true);
      expect(stats.limit).toBeNull();
    });
  });
});
