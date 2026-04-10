/**
 * Tests for lib/repositories/StudentsRepository.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn() },
}));

vi.mock('@/lib/constants/db-columns', () => ({
  STUDENT_COLUMNS: ['id', 'full_name', 'admission_number', 'status', 'tenant_id'],
}));

import { StudentsRepository } from '@/lib/repositories/StudentsRepository';

// ── Query builder factory ──────────────────────────────────────────────────

function makeChain(data: unknown, error: unknown = null, count: number | null = null) {
  const chain: Record<string, unknown> = {};
  const single = { data, error };
  const multi = { data, error };
  const counted = { count, error };

  chain.select = vi.fn(() => chain);
  chain.eq = vi.fn(() => chain);
  chain.limit = vi.fn(() => chain);
  chain.insert = vi.fn(() => chain);
  chain.single = vi.fn(() => single);

  // Make the chain itself thenable (resolves to multi result)
  (chain as unknown as Promise<unknown>).then = (resolve: (v: unknown) => void) => resolve(multi);

  // For countByStatus — select("*", { count }) returns counted
  // We override select for that specific call pattern
  const originalSelect = chain.select as ReturnType<typeof vi.fn>;
  originalSelect.mockImplementation((cols: string, opts?: { count?: string; head?: boolean }) => {
    if (opts?.count === 'exact') {
      const countChain = { ...chain };
      (countChain as unknown as Promise<unknown>).then = (r: (v: unknown) => void) => r(counted);
      countChain.eq = vi.fn(() => countChain);
      return countChain;
    }
    return chain;
  });

  return chain;
}

function makeClient(data: unknown, error: unknown = null, count: number | null = null) {
  const chain = makeChain(data, error, count);
  return { from: vi.fn(() => chain), _chain: chain };
}

describe('StudentsRepository', () => {
  describe('findByAdmissionNumber', () => {
    it('returns the matching student record', async () => {
      const student = { id: 's1', full_name: 'Alice', admission_number: 'ADM-001', status: 'active', tenant_id: 'tid' };
      const client = makeClient(student);
      const repo = new StudentsRepository(client);
      const result = await repo.findByAdmissionNumber('ADM-001');
      expect(result).toEqual(student);
      expect(vi.mocked(client._chain.eq as ReturnType<typeof vi.fn>)).toHaveBeenCalledWith(
        'admission_number',
        'ADM-001',
      );
    });

    it('returns null on error', async () => {
      const client = makeClient(null, { message: 'not found' });
      const repo = new StudentsRepository(client);
      const result = await repo.findByAdmissionNumber('BAD');
      expect(result).toBeNull();
    });
  });

  describe('findActive', () => {
    it('queries for status = active', async () => {
      const students = [{ id: 's1', status: 'active', tenant_id: 'tid', full_name: 'A', admission_number: '1' }];
      const client = makeClient(students);
      const repo = new StudentsRepository(client);
      await repo.findActive();
      expect(vi.mocked(client._chain.eq as ReturnType<typeof vi.fn>)).toHaveBeenCalledWith('status', 'active');
    });

    it('applies limit when provided', async () => {
      const client = makeClient([]);
      const repo = new StudentsRepository(client);
      await repo.findActive(10);
      expect(vi.mocked(client._chain.limit as ReturnType<typeof vi.fn>)).toHaveBeenCalledWith(10);
    });

    it('returns empty array on error', async () => {
      const client = makeClient(null, { message: 'db error' });
      const repo = new StudentsRepository(client);
      const result = await repo.findActive();
      expect(result).toEqual([]);
    });
  });

  describe('countByStatus', () => {
    it('returns the count from backend', async () => {
      const client = makeClient(null, null, 42);
      const repo = new StudentsRepository(client);
      const result = await repo.countByStatus('active');
      expect(result).toBe(42);
    });

    it('returns 0 on error', async () => {
      const client = makeClient(null, { message: 'error' }, null);
      const repo = new StudentsRepository(client);
      const result = await repo.countByStatus('active');
      expect(result).toBe(0);
    });

    it('returns 0 when count is null', async () => {
      const client = makeClient(null, null, null);
      const repo = new StudentsRepository(client);
      const result = await repo.countByStatus('withdrawn');
      expect(result).toBe(0);
    });

    it('passes the correct table name', () => {
      const client = makeClient(null);
      const repo = new StudentsRepository(client);
      // The table name is fixed as "students"
      expect((repo as unknown as { tableName: string }).tableName).toBe('students');
    });
  });
});
