/**
 * Tests for lib/api/index.ts (typed API client)
 *
 * Tests the createResource-based api object: list, get, create, update, delete, find
 * and raw query methods.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('@/lib/caseTransformer', () => ({
  snakeToCamel: vi.fn((obj: unknown) => {
    if (typeof obj !== 'object' || obj === null) return obj;
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
      const camelKey = key.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
      result[camelKey] = value;
    }
    return result;
  }),
  camelToSnake: vi.fn((obj: unknown) => {
    if (typeof obj !== 'object' || obj === null) return obj;
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
      const snakeKey = key.replace(/[A-Z]/g, (l) => `_${l.toLowerCase()}`);
      result[snakeKey] = value;
    }
    return result;
  }),
}));

import { backendApi } from '@/lib/api/backendApi';
import { api } from '@/lib/api/index';

const mockGet = vi.mocked(backendApi.get);
const mockPost = vi.mocked(backendApi.post);
const mockPatch = vi.mocked(backendApi.patch);
const mockDelete = vi.mocked(backendApi.delete);

describe('api (typed API client)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ========== list ==========
  describe('resource.list', () => {
    it('fetches all records with camelCase conversion', async () => {
      mockGet.mockResolvedValueOnce({ data: [{ id: '1', tenant_id: 't1' }] } as any);
      const result = await api.academicYears.list();
      expect(mockGet).toHaveBeenCalledWith('/academic/years', { params: {} });
      expect(result.data).toHaveLength(1);
      expect(result.data[0]).toHaveProperty('tenantId');
      expect(result.error).toBeNull();
    });

    it('supports limit and offset options', async () => {
      mockGet.mockResolvedValueOnce({ data: [] } as any);
      await api.students.list({ limit: 10, offset: 20 });
      expect(mockGet).toHaveBeenCalledWith('/students', {
        params: expect.objectContaining({ limit: 10, offset: 20 }),
      });
    });

    it('converts orderBy to snake_case', async () => {
      mockGet.mockResolvedValueOnce({ data: [] } as any);
      await api.students.list({ orderBy: 'createdAt' as any, ascending: false });
      expect(mockGet).toHaveBeenCalledWith('/students', {
        params: expect.objectContaining({ orderBy: 'created_at', ascending: false }),
      });
    });

    it('returns empty array on error', async () => {
      mockGet.mockRejectedValueOnce(new Error('Network error'));
      const result = await api.academicYears.list();
      expect(result.data).toEqual([]);
      expect(result.error).toBeInstanceOf(Error);
    });
  });

  // ========== get ==========
  describe('resource.get', () => {
    it('fetches a single record by ID', async () => {
      mockGet.mockResolvedValueOnce({ data: { id: '1', start_date: '2025-01-01' } } as any);
      const result = await api.academicYears.get('1');
      expect(mockGet).toHaveBeenCalledWith('/academic/years/1');
      expect(result.data).toHaveProperty('startDate');
      expect(result.error).toBeNull();
    });

    it('returns null data on error', async () => {
      mockGet.mockRejectedValueOnce(new Error('Not found'));
      const result = await api.academicYears.get('999');
      expect(result.data).toBeNull();
      expect(result.error).toBeInstanceOf(Error);
    });
  });

  // ========== create ==========
  describe('resource.create', () => {
    it('creates a record with snake_case conversion', async () => {
      mockPost.mockResolvedValueOnce({ data: { id: '1', tenant_id: 't1' } } as any);
      const result = await api.academicYears.create({ tenantId: 't1', name: '2025' } as any);
      expect(mockPost).toHaveBeenCalledWith('/academic/years', expect.objectContaining({ tenant_id: 't1' }));
      expect(result.data).toHaveProperty('tenantId');
      expect(result.error).toBeNull();
    });

    it('returns null on error', async () => {
      mockPost.mockRejectedValueOnce(new Error('Validation error'));
      const result = await api.academicYears.create({} as any);
      expect(result.data).toBeNull();
      expect(result.error).toBeInstanceOf(Error);
    });
  });

  // ========== update ==========
  describe('resource.update', () => {
    it('updates a record by ID', async () => {
      mockPatch.mockResolvedValueOnce({ data: { id: '1', name: 'Updated' } } as any);
      const result = await api.academicYears.update('1', { name: 'Updated' } as any);
      expect(mockPatch).toHaveBeenCalledWith('/academic/years/1', expect.any(Object));
      expect(result.data).toBeDefined();
      expect(result.error).toBeNull();
    });

    it('returns null on error', async () => {
      mockPatch.mockRejectedValueOnce(new Error('fail'));
      const result = await api.academicYears.update('1', {} as any);
      expect(result.data).toBeNull();
      expect(result.error).toBeInstanceOf(Error);
    });
  });

  // ========== delete ==========
  describe('resource.delete', () => {
    it('deletes a record by ID', async () => {
      mockDelete.mockResolvedValueOnce({} as any);
      const result = await api.academicYears.delete('1');
      expect(mockDelete).toHaveBeenCalledWith('/academic/years/1');
      expect(result.error).toBeNull();
    });

    it('returns error on failure', async () => {
      mockDelete.mockRejectedValueOnce(new Error('Cannot delete'));
      const result = await api.academicYears.delete('1');
      expect(result.error).toBeInstanceOf(Error);
    });
  });

  // ========== find ==========
  describe('resource.find', () => {
    it('passes filters as snake_case params', async () => {
      mockGet.mockResolvedValueOnce({ data: [{ id: '1' }] } as any);
      const result = await api.students.find({ firstName: 'John' } as any);
      expect(mockGet).toHaveBeenCalledWith('/students', {
        params: expect.objectContaining({ first_name: 'John' }),
      });
      expect(result.data).toHaveLength(1);
    });

    it('supports limit and orderBy options', async () => {
      mockGet.mockResolvedValueOnce({ data: [] } as any);
      await api.students.find({} as any, { limit: 5, orderBy: 'lastName' as any });
      expect(mockGet).toHaveBeenCalledWith('/students', {
        params: expect.objectContaining({ limit: 5, orderBy: 'last_name' }),
      });
    });

    it('returns empty array on error', async () => {
      mockGet.mockRejectedValueOnce(new Error('fail'));
      const result = await api.students.find({} as any);
      expect(result.data).toEqual([]);
      expect(result.error).toBeInstanceOf(Error);
    });
  });

  // ========== raw.query ==========
  describe('raw.query', () => {
    it('executes custom GET with camelCase conversion', async () => {
      mockGet.mockResolvedValueOnce({ data: { total_count: 100 } } as any);
      const result = await api.raw.query('/custom/endpoint', { filter: 'x' });
      expect(mockGet).toHaveBeenCalledWith('/custom/endpoint', { params: { filter: 'x' } });
      expect(result.data).toHaveProperty('totalCount');
    });

    it('returns null on error', async () => {
      mockGet.mockRejectedValueOnce(new Error('fail'));
      const result = await api.raw.query('/fail');
      expect(result.data).toBeNull();
      expect(result.error).toBeInstanceOf(Error);
    });
  });

  // ========== raw.queryList ==========
  describe('raw.queryList', () => {
    it('executes custom GET list with camelCase conversion', async () => {
      mockGet.mockResolvedValueOnce({ data: [{ user_name: 'test' }] } as any);
      const result = await api.raw.queryList('/custom/list');
      expect(result.data).toHaveLength(1);
      expect(result.data[0]).toHaveProperty('userName');
    });

    it('returns empty array on error', async () => {
      mockGet.mockRejectedValueOnce(new Error('fail'));
      const result = await api.raw.queryList('/fail');
      expect(result.data).toEqual([]);
      expect(result.error).toBeInstanceOf(Error);
    });
  });

  // ========== Resource endpoints are correct ==========
  describe('resource endpoint mapping', () => {
    it.each([
      // R10-14: backend controllers are @Controller('academic') (singular) +
      // a standalone @Controller('classes'); the plural /academics/* never routed.
      ['academicYears', '/academic/years'],
      ['terms', '/academic/terms'],
      ['schools', '/admin/schools'],
      ['profiles', '/users/profiles'],
      ['students', '/students'],
      ['classSections', '/classes'],
      ['courses', '/academic/courses'],
      ['assessments', '/assessments'],
      ['grades', '/grades'],
      ['invoices', '/finance/invoices'],
      ['payments', '/finance/payments'],
    ] as const)('api.%s uses correct endpoint', async (resource, expectedPath) => {
      mockGet.mockResolvedValueOnce({ data: [] } as any);
      await (api as any)[resource].list();
      expect(mockGet).toHaveBeenCalledWith(expectedPath, expect.any(Object));
    });
  });
});
