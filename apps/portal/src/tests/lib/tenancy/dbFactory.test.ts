import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock @supabase/supabase-js before importing dbFactory
vi.mock('@supabase/supabase-js', () => ({
  createClient: vi.fn(() => ({
    auth: { getSession: vi.fn() },
    from: vi.fn(),
  })),
}));

import { createClient } from '@supabase/supabase-js';
import { dbFactory, getTenantClient } from '@/lib/tenancy/dbFactory';

describe('dbFactory', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('dbFactory()', () => {
    it('calls createClient with VITE env vars', () => {
      dbFactory();
      expect(createClient).toHaveBeenCalledOnce();
    });

    it('passes persistSession: true', () => {
      dbFactory();
      const [, , options] = (createClient as ReturnType<typeof vi.fn>).mock.calls[0];
      expect(options.auth.persistSession).toBe(true);
    });

    it('passes autoRefreshToken: true', () => {
      dbFactory();
      const [, , options] = (createClient as ReturnType<typeof vi.fn>).mock.calls[0];
      expect(options.auth.autoRefreshToken).toBe(true);
    });

    it('returns the client returned by createClient', () => {
      const mockClient = { from: vi.fn() };
      (createClient as ReturnType<typeof vi.fn>).mockReturnValueOnce(mockClient);
      const result = dbFactory();
      expect(result).toBe(mockClient);
    });
  });

  describe('getTenantClient()', () => {
    it('returns a client regardless of schema name', () => {
      const client = getTenantClient('tenant_schema_001');
      expect(client).toBeDefined();
      expect(createClient).toHaveBeenCalled();
    });

    it('returns a client when schemaName is null', () => {
      const client = getTenantClient(null);
      expect(client).toBeDefined();
    });

    it('delegates to dbFactory (same createClient call count)', () => {
      getTenantClient('schema_x');
      expect(createClient).toHaveBeenCalledOnce();
    });
  });
});
