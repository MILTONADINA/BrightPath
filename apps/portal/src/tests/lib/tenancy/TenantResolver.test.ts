import { describe, it, expect, beforeEach, vi } from 'vitest';
import { tenantResolver } from '@/lib/tenancy/TenantResolver';
import type { TenantInfo } from '@/lib/tenancy/TenantResolver';

describe('TenantResolver', () => {
  beforeEach(() => {
    tenantResolver.clearCache();
  });

  describe('resolve()', () => {
    it('returns TenantInfo with shared isolation for any tenantId', async () => {
      const result = await tenantResolver.resolve('tenant-abc');
      expect(result).toMatchObject<TenantInfo>({
        tenantId: 'tenant-abc',
        schemaName: null,
        isolationType: 'shared',
      });
    });

    it('caches result on second call', async () => {
      const first = await tenantResolver.resolve('tenant-cache');
      const second = await tenantResolver.resolve('tenant-cache');
      expect(first).toBe(second);
    });

    it('returns different objects for different tenantIds', async () => {
      const a = await tenantResolver.resolve('tenant-a');
      const b = await tenantResolver.resolve('tenant-b');
      expect(a.tenantId).toBe('tenant-a');
      expect(b.tenantId).toBe('tenant-b');
    });

    it('isolationType is always "shared" in V1', async () => {
      const result = await tenantResolver.resolve('any-tenant');
      expect(result.isolationType).toBe('shared');
    });

    it('schemaName is null in V1 shared model', async () => {
      const result = await tenantResolver.resolve('any-tenant');
      expect(result.schemaName).toBeNull();
    });
  });

  describe('registerTenant()', () => {
    it('stores tenant with per_schema isolation in cache', async () => {
      await tenantResolver.registerTenant('tenant-schema', 'tenant_schema_name');
      const result = await tenantResolver.resolve('tenant-schema');
      expect(result.isolationType).toBe('per_schema');
      expect(result.schemaName).toBe('tenant_schema_name');
    });

    it('overwrites previously cached tenant', async () => {
      // First resolve to cache as shared
      await tenantResolver.resolve('tenant-overwrite');
      // Then register as per_schema
      await tenantResolver.registerTenant('tenant-overwrite', 'new_schema');
      const result = await tenantResolver.resolve('tenant-overwrite');
      expect(result.isolationType).toBe('per_schema');
      expect(result.schemaName).toBe('new_schema');
    });
  });

  describe('clearCache()', () => {
    it('removes all cached entries', async () => {
      await tenantResolver.resolve('tenant-to-clear');
      tenantResolver.clearCache();
      // After clearing, resolve returns a fresh object (no cached reference)
      const result = await tenantResolver.resolve('tenant-to-clear');
      expect(result).toBeDefined();
      // It should be a new lookup (shared isolation default)
      expect(result.isolationType).toBe('shared');
    });
  });

  describe('IsolationType type', () => {
    it('supports valid isolation type values', () => {
      const types: import('@/lib/tenancy/TenantResolver').IsolationType[] = [
        'shared',
        'per_schema',
        'per_database',
      ];
      expect(types).toHaveLength(3);
    });
  });
});
