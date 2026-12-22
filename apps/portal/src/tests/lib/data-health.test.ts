import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGet = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
  },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn() },
}));

import { runHealthChecks } from '@/lib/data-health';

describe('data-health', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ------------------------------------------------------------------ runHealthChecks
  describe('runHealthChecks', () => {
    it('returns an array of 5 checks', async () => {
      mockGet.mockResolvedValue({ data: [] });
      const results = await runHealthChecks('tenant1');
      expect(results).toHaveLength(5);
    });

    it('returns the expected check IDs', async () => {
      mockGet.mockResolvedValue({ data: [] });
      const results = await runHealthChecks('tenant1');
      const ids = results.map((r) => r.id);
      expect(ids).toContain('students-no-guardian');
      expect(ids).toContain('staff-no-department');
      expect(ids).toContain('duplicate-emails');
      expect(ids).toContain('students-no-class');
      expect(ids).toContain('incomplete-profiles');
    });

    it('calls backend API with tenantId param', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await runHealthChecks('tenant-abc');
      expect(mockGet).toHaveBeenCalledWith('/admin/data-health', {
        params: { tenantId: 'tenant-abc' },
      });
    });

    it('maps backend count 0 to status "clean"', async () => {
      mockGet.mockResolvedValue({
        data: [{ id: 'students-no-guardian', count: 0 }],
      });
      const results = await runHealthChecks('tenant1');
      const check = results.find((r) => r.id === 'students-no-guardian');
      expect(check?.status).toBe('clean');
      expect(check?.count).toBe(0);
    });

    it('maps count 1-10 to status "warning"', async () => {
      mockGet.mockResolvedValue({
        data: [{ id: 'duplicate-emails', count: 5 }],
      });
      const results = await runHealthChecks('tenant1');
      const check = results.find((r) => r.id === 'duplicate-emails');
      expect(check?.status).toBe('warning');
      expect(check?.count).toBe(5);
    });

    it('maps count > 10 to status "critical"', async () => {
      mockGet.mockResolvedValue({
        data: [{ id: 'students-no-class', count: 11 }],
      });
      const results = await runHealthChecks('tenant1');
      const check = results.find((r) => r.id === 'students-no-class');
      expect(check?.status).toBe('critical');
    });

    it('maps missing check id to count -1 and status "warning"', async () => {
      mockGet.mockResolvedValue({ data: [] });
      const results = await runHealthChecks('tenant1');
      expect(results.length).toBeGreaterThan(0);
      for (const result of results) {
        expect(result.count).toBe(-1);
        expect(result.status).toBe('warning');
      }
    });

    it('returns warning status when data is null', async () => {
      mockGet.mockResolvedValue({ data: null });
      const results = await runHealthChecks('tenant1');
      expect(results).toHaveLength(5);
      for (const result of results) {
        expect(result.status).toBe('warning');
      }
    });

    it('every result has a query function', async () => {
      mockGet.mockResolvedValue({ data: [] });
      const results = await runHealthChecks('tenant1');
      expect(results.length).toBeGreaterThan(0);
      for (const result of results) {
        expect(typeof result.query).toBe('function');
      }
    });

    it('query function returns the count', async () => {
      mockGet.mockResolvedValue({
        data: [{ id: 'duplicate-emails', count: 7 }],
      });
      const results = await runHealthChecks('tenant1');
      const check = results.find((r) => r.id === 'duplicate-emails');
      const count = await check!.query();
      expect(count).toBe(7);
    });

    it('returns all warning checks on API error', async () => {
      mockGet.mockRejectedValue(new Error('network error'));
      const results = await runHealthChecks('tenant1');
      expect(results).toHaveLength(5);
      for (const result of results) {
        expect(result.status).toBe('warning');
        expect(result.count).toBe(-1);
      }
    });

    it('each check has title and description', async () => {
      mockGet.mockResolvedValue({ data: [] });
      const results = await runHealthChecks('tenant1');
      expect(results.length).toBeGreaterThan(0);
      for (const result of results) {
        expect(typeof result.title).toBe('string');
        expect(typeof result.description).toBe('string');
        expect(result.title.length).toBeGreaterThan(0);
        expect(result.description.length).toBeGreaterThan(0);
      }
    });
  });
});
