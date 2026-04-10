/**
 * Tests for lib/repositories/BaseRepository.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn() },
}));

import { BaseRepository } from '@/lib/repositories/BaseRepository';

// Concrete subclass for testing the abstract base
class TestRepository extends BaseRepository<{ id: string; name: string; tenant_id: string }> {
  constructor(client: unknown, tenantId?: string) {
    super(client, 'test_table', tenantId);
  }
}

// ── Query builder factory ──────────────────────────────────────────────────

function makeQueryBuilder(returnData: unknown, returnError: unknown = null) {
  const chain: Record<string, unknown> = {};
  const end = { data: returnData, error: returnError, count: returnData };

  chain.select = vi.fn(() => chain);
  chain.eq = vi.fn(() => chain);
  chain.limit = vi.fn(() => chain);
  chain.insert = vi.fn(() => chain);
  chain.update = vi.fn(() => chain);
  chain.delete = vi.fn(() => chain);
  chain.single = vi.fn(() => end);

  // For findAll / findById without .single()
  Object.defineProperty(chain, 'then', {
    get() {
      return (resolve: (v: unknown) => void) => resolve(end);
    },
  });

  return chain;
}

function makeClient(returnData: unknown, returnError: unknown = null) {
  const query = makeQueryBuilder(returnData, returnError);
  return { from: vi.fn(() => query), _query: query };
}

describe('BaseRepository', () => {
  // ── setTenantId ──────────────────────────────────────────────────────────

  describe('setTenantId', () => {
    it('sets the tenantId on the instance', () => {
      const repo = new TestRepository({});
      expect((repo as unknown as { tenantId: string | null }).tenantId).toBeNull();
      repo.setTenantId('tenant-1');
      expect((repo as unknown as { tenantId: string }).tenantId).toBe('tenant-1');
    });
  });

  // ── ensureTenantId ────────────────────────────────────────────────────────

  describe('ensureTenantId (via create)', () => {
    it('throws when no tenantId is set and none is provided', async () => {
      const client = makeClient(null);
      const repo = new TestRepository(client);
      await expect(repo.create({ name: 'test' })).rejects.toThrow(/Tenant ID required/);
    });

    it('does not throw when tenantId provided at call time', async () => {
      const client = makeClient({ id: '1', name: 'test', tenant_id: 'tid' });
      const repo = new TestRepository(client);
      await expect(repo.create({ name: 'test' }, 'tid')).resolves.not.toThrow();
    });
  });

  // ── findById ──────────────────────────────────────────────────────────────

  describe('findById', () => {
    it('returns the record when found', async () => {
      const record = { id: 'rec-1', name: 'Alice', tenant_id: 'tid' };
      const client = makeClient(record);
      const repo = new TestRepository(client);
      const result = await repo.findById('rec-1');
      expect(result).toEqual(record);
    });

    it('returns null on error', async () => {
      const client = makeClient(null, { message: 'not found' });
      const repo = new TestRepository(client);
      const result = await repo.findById('bad-id');
      expect(result).toBeNull();
    });

    it('adds tenant_id eq filter when tenantId is set', async () => {
      const record = { id: 'rec-1', name: 'Alice', tenant_id: 'tid' };
      const client = makeClient(record);
      const repo = new TestRepository(client, 'tid');
      await repo.findById('rec-1');
      const query = client._query;
      expect(vi.mocked(query.eq as ReturnType<typeof vi.fn>).mock.calls).toEqual(
        expect.arrayContaining([['id', 'rec-1'], ['tenant_id', 'tid']]),
      );
    });
  });

  // ── findAll ───────────────────────────────────────────────────────────────

  describe('findAll', () => {
    it('returns an array of records', async () => {
      const records = [{ id: 'r1', name: 'A', tenant_id: 'tid' }];
      const client = makeClient(records);
      const repo = new TestRepository(client, 'tid');
      const result = await repo.findAll();
      expect(result).toEqual(records);
    });

    it('returns empty array on error', async () => {
      const client = makeClient(null, { message: 'db error' });
      const repo = new TestRepository(client, 'tid');
      const result = await repo.findAll();
      expect(result).toEqual([]);
    });

    it('applies limit when provided', async () => {
      const client = makeClient([]);
      const repo = new TestRepository(client, 'tid');
      await repo.findAll(5);
      const query = client._query;
      expect(vi.mocked(query.limit as ReturnType<typeof vi.fn>)).toHaveBeenCalledWith(5);
    });
  });

  // ── create ────────────────────────────────────────────────────────────────

  describe('create', () => {
    it('injects tenant_id into insert data', async () => {
      const created = { id: 'new-1', name: 'Bob', tenant_id: 'tid' };
      const client = makeClient(created);
      const repo = new TestRepository(client);
      const result = await repo.create({ name: 'Bob' }, 'tid');
      expect(result).toEqual(created);
      const query = client._query;
      const insertArg = vi.mocked(query.insert as ReturnType<typeof vi.fn>).mock.calls[0][0];
      expect(insertArg).toMatchObject({ name: 'Bob', tenant_id: 'tid' });
    });

    it('prefers provided tenantId over instance tenantId', async () => {
      const created = { id: 'new-2', name: 'X', tenant_id: 'override' };
      const client = makeClient(created);
      const repo = new TestRepository(client, 'instance-tid');
      const result = await repo.create({ name: 'X' }, 'override');
      const query = client._query;
      const insertArg = vi.mocked(query.insert as ReturnType<typeof vi.fn>).mock.calls[0][0];
      expect(insertArg.tenant_id).toBe('override');
      expect(result).toEqual(created);
    });
  });

  // ── update ────────────────────────────────────────────────────────────────

  describe('update', () => {
    it('returns the updated record', async () => {
      const updated = { id: 'r1', name: 'Updated', tenant_id: 'tid' };
      const client = makeClient(updated);
      const repo = new TestRepository(client, 'tid');
      const result = await repo.update('r1', { name: 'Updated' });
      expect(result).toEqual(updated);
    });

    it('throws on error', async () => {
      const client = makeClient(null, { message: 'constraint error' });
      const repo = new TestRepository(client, 'tid');
      await expect(repo.update('r1', { name: 'X' })).rejects.toBeTruthy();
    });
  });

  // ── delete ────────────────────────────────────────────────────────────────

  describe('delete', () => {
    it('returns true on success', async () => {
      const client = makeClient(null, null);
      const repo = new TestRepository(client, 'tid');
      const result = await repo.delete('r1');
      expect(result).toBe(true);
    });

    it('returns false on error', async () => {
      const client = makeClient(null, { message: 'not found' });
      const repo = new TestRepository(client, 'tid');
      const result = await repo.delete('bad-id');
      expect(result).toBe(false);
    });
  });
});
