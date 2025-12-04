import { describe, it, expect, vi, beforeEach } from 'vitest';
import { checkRateLimit, recordUsage, getUsageStats } from '@/lib/rate-limiting/rateLimitService';

// Mock Supabase client - must be defined inside the factory to avoid hoisting issues
vi.mock('@/integrations/supabase/client', () => {
  const mockGetUser = vi.fn();
  const mockFrom = vi.fn();
  const mockRpc = vi.fn();

  return {
    supabase: {
      auth: {
        getUser: mockGetUser
      },
      from: mockFrom,
      rpc: mockRpc
    }
  };
});

describe('Rate Limiting Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('checkRateLimit', () => {
    it('should allow operation when quota is available', async () => {
      const { supabase } = await import('@/integrations/supabase/client');

      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: { id: 'user-123' } },
        error: null
      } as never);

      vi.mocked(supabase.from).mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: { tenant_id: 'tenant-123' },
          error: null
        })
      });

      vi.mocked(supabase.rpc).mockResolvedValue({
        data: {
          allowed: true,
          limit: 100,
          current: 50,
          available: 50
        },
        error: null
      });

      const result = await checkRateLimit('bulk_import', 10);

      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(50);
      expect(result.limit).toBe(100);
    });

    it('should deny operation when quota is exceeded', async () => {
      const { supabase } = await import('@/integrations/supabase/client');

      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: { id: 'user-123' } },
        error: null
      } as never);

      vi.mocked(supabase.from).mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: { tenant_id: 'tenant-123' },
          error: null
        })
      });

      vi.mocked(supabase.rpc).mockResolvedValue({
        data: {
          allowed: false,
          limit: 100,
          current: 100,
          available: 0,
          reason: 'Quota exceeded for bulk_import'
        },
        error: null
      });

      const result = await checkRateLimit('bulk_import', 10);

      expect(result.allowed).toBe(false);
      expect(result.message).toContain('Quota exceeded');
    });

    it('should fail open when quota check errors', async () => {
      const { supabase } = await import('@/integrations/supabase/client');

      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: { id: 'user-123' } },
        error: null
      } as never);

      vi.mocked(supabase.from).mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockRejectedValue(new Error('Database error'))
      });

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

      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: { id: 'user-123' } },
        error: null
      } as never);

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
        if (table === 'profiles') return profilesMock as ReturnType<typeof supabase.from>;
        if (table === 'usage_counters') return usageCountersMock as ReturnType<typeof supabase.from>;
        return usageCountersMock as ReturnType<typeof supabase.from>;
      });

      await recordUsage('export', 1);

      expect(usageCountersMock.update).toHaveBeenCalledWith({
        current_value: 11
      });
    });

    it('should create new counter when none exists', async () => {
      const { supabase } = await import('@/integrations/supabase/client');

      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: { id: 'user-123' } },
        error: null
      } as never);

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
        if (table === 'profiles') return profilesMock as ReturnType<typeof supabase.from>;
        if (table === 'usage_counters') return usageCountersMock as ReturnType<typeof supabase.from>;
        return usageCountersMock as ReturnType<typeof supabase.from>;
      });

      await recordUsage('message_send', 5);

      expect(usageCountersMock.insert).toHaveBeenCalled();
    });

    it('should not throw when recording fails', async () => {
      const { supabase } = await import('@/integrations/supabase/client');

      vi.mocked(supabase.auth.getUser).mockRejectedValue(new Error('Auth error'));

      // Should not throw
      await expect(recordUsage('export', 1)).resolves.toBeUndefined();
    });
  });

  describe('getUsageStats', () => {
    it('should return usage statistics', async () => {
      const { supabase } = await import('@/integrations/supabase/client');

      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: { id: 'user-123' } },
        error: null
      } as never);

      vi.mocked(supabase.from).mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: { tenant_id: 'tenant-123' },
          error: null
        })
      });

      vi.mocked(supabase.rpc).mockResolvedValue({
        data: {
          limit: 100,
          current: 75,
          percent_used: 75,
          unlimited: false
        },
        error: null
      });

      const stats = await getUsageStats('bulk_import');

      expect(stats.current).toBe(75);
      expect(stats.limit).toBe(100);
      expect(stats.percentUsed).toBe(75);
      expect(stats.unlimited).toBe(false);
    });

    it('should handle unlimited quota', async () => {
      const { supabase } = await import('@/integrations/supabase/client');

      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: { id: 'user-123' } },
        error: null
      } as never);

      vi.mocked(supabase.from).mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: { tenant_id: 'tenant-123' },
          error: null
        })
      });

      vi.mocked(supabase.rpc).mockResolvedValue({
        data: null,
        error: null
      });

      const stats = await getUsageStats('export');

      expect(stats.unlimited).toBe(true);
      expect(stats.limit).toBeNull();
    });
  });
});
