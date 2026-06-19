/**
 * Additional tests for lib/api/index.ts
 *
 * Covers raw.query, raw.queryList, and error paths for the typed api object.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

vi.mock('@/lib/caseTransformer', () => ({
  snakeToCamel: vi.fn((obj: unknown) => obj),
  camelToSnake: vi.fn((obj: unknown) => obj),
}));

import { api } from '@/lib/api/index';

describe('api/index — typed api client', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: { id: 'new1' } });
    mockPatch.mockResolvedValue({ data: { id: 'r1' } });
    mockDelete.mockResolvedValue({ data: undefined });
  });

  describe('resource.list', () => {
    it('calls GET on the resource path', async () => {
      await api.academicYears.list();
      // Backend controller is @Controller('academic') (singular).
      expect(mockGet).toHaveBeenCalledWith('/academic/years', { params: {} });
    });

    it('points classSections at the routed /classes controller', async () => {
      await api.classSections.list();
      expect(mockGet).toHaveBeenCalledWith('/classes', { params: {} });
    });

    it('points courses at the routed /academic/courses controller', async () => {
      await api.courses.list();
      expect(mockGet).toHaveBeenCalledWith('/academic/courses', { params: {} });
    });

    it('returns { data, error: null } on success', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'y1' }] });
      const result = await api.academicYears.list();
      expect(result.error).toBeNull();
      expect(Array.isArray(result.data)).toBe(true);
    });

    it('returns { data: [], error } on failure', async () => {
      mockGet.mockRejectedValue(new Error('Network error'));
      const result = await api.academicYears.list();
      expect(result.data).toEqual([]);
      expect(result.error).toBeInstanceOf(Error);
    });
  });

  describe('resource.get', () => {
    it('calls GET /resource/:id', async () => {
      mockGet.mockResolvedValue({ data: { id: 'y1' } });
      await api.terms.get('y1');
      expect(mockGet).toHaveBeenCalledWith('/academic/terms/y1');
    });

    it('returns { data, error: null } on success', async () => {
      mockGet.mockResolvedValue({ data: { id: 'y1' } });
      const result = await api.terms.get('y1');
      expect(result.error).toBeNull();
    });

    it('returns { data: null, error } on failure', async () => {
      mockGet.mockRejectedValue(new Error('Not found'));
      const result = await api.terms.get('bad');
      expect(result.data).toBeNull();
      expect(result.error).toBeInstanceOf(Error);
    });
  });

  describe('resource.create', () => {
    it('calls POST on the resource path', async () => {
      mockPost.mockResolvedValue({ data: { id: 's1' } });
      await api.schools.create({ name: 'Test School' });
      expect(mockPost).toHaveBeenCalled();
    });

    it('returns { data, error: null } on success', async () => {
      mockPost.mockResolvedValue({ data: { id: 's1' } });
      const result = await api.schools.create({ name: 'Test School' });
      expect(result.error).toBeNull();
    });
  });

  describe('resource.update', () => {
    it('calls PATCH /resource/:id', async () => {
      mockPatch.mockResolvedValue({ data: { id: 's1' } });
      await api.schools.update('s1', { name: 'Updated' });
      expect(mockPatch).toHaveBeenCalled();
    });
  });

  describe('resource.delete', () => {
    it('calls DELETE /resource/:id', async () => {
      await api.schools.delete('s1');
      expect(mockDelete).toHaveBeenCalledWith('/admin/schools/s1');
    });

    it('returns { error: null } on success', async () => {
      const result = await api.schools.delete('s1');
      expect(result.error).toBeNull();
    });

    it('returns { error } on failure', async () => {
      mockDelete.mockRejectedValue(new Error('Forbidden'));
      const result = await api.schools.delete('bad');
      expect(result.error).toBeInstanceOf(Error);
    });
  });

  describe('raw.query', () => {
    it('calls GET on the provided path', async () => {
      mockGet.mockResolvedValue({ data: { count: 5 } });
      const result = await api.raw.query('/custom/path', { filter: 'x' });
      expect(mockGet).toHaveBeenCalledWith('/custom/path', { params: { filter: 'x' } });
      expect(result.error).toBeNull();
    });

    it('returns { data: null, error } on failure', async () => {
      mockGet.mockRejectedValue(new Error('Server error'));
      const result = await api.raw.query('/broken');
      expect(result.data).toBeNull();
      expect(result.error).toBeInstanceOf(Error);
    });
  });

  describe('raw.queryList', () => {
    it('calls GET and returns array with error: null', async () => {
      mockGet.mockResolvedValue({ data: [{ id: '1' }, { id: '2' }] });
      const result = await api.raw.queryList('/some/list');
      expect(mockGet).toHaveBeenCalledWith('/some/list', { params: undefined });
      expect(result.error).toBeNull();
      expect(result.data).toHaveLength(2);
    });

    it('returns { data: [], error } on failure', async () => {
      mockGet.mockRejectedValue(new Error('Timeout'));
      const result = await api.raw.queryList('/some/list');
      expect(result.data).toEqual([]);
      expect(result.error).toBeInstanceOf(Error);
    });
  });
});
