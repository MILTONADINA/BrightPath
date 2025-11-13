import { describe, it, expect, vi, beforeEach } from 'vitest';
import { checkRateLimit, recordUsage, getUsageStats } from '@/lib/rate-limiting/rateLimitService';

// Mock Supabase client
vi.mock('@/integrations/supabase/client.ts', () => ({
  supabase: {
    auth: {
      getUser: vi.fn()
    },
    from: vi.fn(),
    rpc: vi.fn()
  }
}));

describe('Rate Limiting Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('checkRateLimit', () => {
    it('should allow operation when quota is available', async () => {
      const { supabase } = await import('@/integrations/supabase/client.ts');

      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: { id: 'user-123' } },
        error: null
      } as unknown);

      vi.mocked(supabase.from).mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: { tenant_id: 'tenant-123' },
          error: null
        })
      } as unknown);

      vi.mocked(supabase.rpc).mockResolvedValue({
        data: {
          allowed: true,
          limit: 100,
          current: 50,
          available: 50
        },
        error: null
      } as unknown);

      const result = await checkRateLimit('bulk_import', 10);

      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(50);
      expect(result.limit).toBe(100);
    });

    it('should deny operation when quota is exceeded', async () => {
      const { supabase } = await import('@/integrations/supabase/client.ts');

      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: { id: 'user-123' } },
        error: null
      } as unknown);

      vi.mocked(supabase.from).mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: { tenant_id: 'tenant-123' },
          error: null
        })
      } as unknown);

      vi.mocked(supabase.rpc).mockResolvedValue({
        data: {
          allowed: false,
          limit: 100,
          current: 100,
          available: 0,
          reason: 'Quota exceeded for bulk_import'
        },
        error: null
      } as unknown);

      const result = await checkRateLimit('bulk_import', 10);

      expect(result.allowed).toBe(false);
      expect(result.message).toContain('Quota exceeded');
    });

    it('should fail open when quota check errors', async () => {
      const { supabase } = await import('@/integrations/supabase/client.ts');

      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: { id: 'user-123' } },
        error: null
      } as unknown);

      vi.mocked(supabase.from).mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockRejectedValue(new Error('Database error'))
      } as unknown);

      const result = await checkRateLimit('bulk_import', 10);

      // Should allow operation when check fails
      expect(result.allowed).toBe(true);
    });

    it('should deny when user is not authenticated', async () => {
      const { supabase } = await import('@/integrations/supabase/client.ts');

      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: null },
        error: null
      } as unknown);

      const result = await checkRateLimit('invite_send', 1);

      expect(result.allowed).toBe(false);
      expect(result.message).toBe('Not authenticated');
    });
  });

  describe('recordUsage', () => {
    it('should record usage successfully', async () => {
      const { supabase } = await import('@/integrations/supabase/client.ts');

      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: { id: 'user-123' } },
        error: null
      } as unknown);

      const updateChain = {
        eq: vi.fn().mockReturnThis(),
        then: vi.fn((resolve) => Promise.resolve({ data: null, error: null }).then(resolve)),
      };

      const usageCountersMock = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        gte: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: { id: 'counter-123', current_value: 10 },
          error: null
        }),
        update: vi.fn().mockReturnValue(updateChain)
      };

      const profilesMock = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: { tenant_id: 'test-tenant-id' },
          error: null
        }),
      };

      vi.mocked(supabase.from).mockImplementation((table: string) => {
        if (table === 'profiles') return profilesMock as unknown;
        if (table === 'usage_counters') return usageCountersMock as unknown;
        return usageCountersMock as unknown;
      });

      await recordUsage('export', 1);

      expect(usageCountersMock.update).toHaveBeenCalledWith({
        current_value: 11
      });
    });

    it('should create new counter when none exists', async () => {
      const { supabase } = await import('@/integrations/supabase/client.ts');

      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: { id: 'user-123' } },
        error: null
      } as unknown);

      const insertChain = {
        then: vi.fn((resolve) => Promise.resolve({ data: null, error: null }).then(resolve)),
      };

      const usageCountersMock = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        gte: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: null,
          error: null
        }),
        insert: vi.fn().mockReturnValue(insertChain)
      };

      const profilesMock = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: { tenant_id: 'test-tenant-id' },
          error: null
        }),
      };

      vi.mocked(supabase.from).mockImplementation((table: string) => {
        if (table === 'profiles') return profilesMock as unknown;
        if (table === 'usage_counters') return usageCountersMock as unknown;
        return usageCountersMock as unknown;
      });

      await recordUsage('message_send', 5);

      expect(usageCountersMock.insert).toHaveBeenCalled();
    });

    it('should not throw when recording fails', async () => {
      const { supabase } = await import('@/integrations/supabase/client.ts');

      vi.mocked(supabase.auth.getUser).mockRejectedValue(new Error('Auth error'));

      // Should not throw
      await expect(recordUsage('export', 1)).resolves.toBeUndefined();
    });
  });

  describe('getUsageStats', () => {
    it('should return usage statistics', async () => {
      const { supabase } = await import('@/integrations/supabase/client.ts');

      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: { id: 'user-123' } },
        error: null
      } as unknown);

      vi.mocked(supabase.from).mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: { tenant_id: 'tenant-123' },
          error: null
        })
      } as unknown);

      vi.mocked(supabase.rpc).mockResolvedValue({
        data: {
          limit: 100,
          current: 75,
          percent_used: 75,
          unlimited: false
        },
        error: null
      } as unknown);

      const stats = await getUsageStats('bulk_import');

      expect(stats.current).toBe(75);
      expect(stats.limit).toBe(100);
      expect(stats.percentUsed).toBe(75);
      expect(stats.unlimited).toBe(false);
    });

    it('should handle unlimited quota', async () => {
      const { supabase } = await import('@/integrations/supabase/client.ts');

      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: { id: 'user-123' } },
        error: null
      } as unknown);

      vi.mocked(supabase.from).mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: { tenant_id: 'tenant-123' },
          error: null
        })
      } as unknown);

      vi.mocked(supabase.rpc).mockResolvedValue({
        data: null,
        error: null
      } as unknown);

      const stats = await getUsageStats('export');

      expect(stats.unlimited).toBe(true);
      expect(stats.limit).toBeNull();
    });
  });
});
