import { describe, it, expect, beforeEach, vi } from 'vitest';

// Mock the supabase client (required by backendApi interceptor)
vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      refreshSession: vi.fn().mockResolvedValue({ data: { session: null } }),
    },
  },
}));

// Mock axios so backendApi uses our mock instead of making real HTTP requests
const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPut = vi.fn();
const mockDelete = vi.fn();

vi.mock('axios', () => {
  const instance = {
    get: mockGet,
    post: mockPost,
    put: mockPut,
    delete: mockDelete,
    defaults: { withCredentials: false, headers: { common: {}, post: {} } },
    interceptors: {
      request: { use: vi.fn() },
      response: { use: vi.fn() },
    },
  };
  return {
    default: {
      create: vi.fn(() => instance),
    },
  };
});

describe('Database Operations Integration (via backendApi)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('SELECT Operations (GET)', () => {
    it('should fetch data with GET', async () => {
      const mockData = [{ id: '1', full_name: 'Test User' }];
      mockGet.mockResolvedValue({ data: mockData, status: 200 });

      const { backendApi } = await import('@/lib/api/backend-api-client');
      const result = await backendApi.get('/users/profiles');

      expect(mockGet).toHaveBeenCalledWith('/users/profiles');
      expect(result.data).toEqual(mockData);
    });

    it('should handle GET errors', async () => {
      const mockError = { response: { status: 500, data: { message: 'Database error' } } };
      mockGet.mockRejectedValue(mockError);

      const { backendApi } = await import('@/lib/api/backend-api-client');

      await expect(backendApi.get('/users/profiles')).rejects.toEqual(mockError);
    });
  });

  describe('INSERT Operations (POST)', () => {
    it('should insert data with POST', async () => {
      const mockData = { id: '1', full_name: 'Test User' };
      mockPost.mockResolvedValue({ data: mockData, status: 201 });

      const { backendApi } = await import('@/lib/api/backend-api-client');
      const result = await backendApi.post('/users/profiles', mockData);

      expect(mockPost).toHaveBeenCalledWith('/users/profiles', mockData);
      expect(result.data).toEqual(mockData);
    });

    it('should handle POST errors', async () => {
      const mockError = { response: { status: 409, data: { message: 'Unique constraint violation' } } };
      mockPost.mockRejectedValue(mockError);

      const { backendApi } = await import('@/lib/api/backend-api-client');

      await expect(backendApi.post('/users/profiles', { full_name: 'Test' })).rejects.toEqual(mockError);
    });
  });

  describe('UPDATE Operations (PUT)', () => {
    it('should update data with PUT', async () => {
      mockPut.mockResolvedValue({ data: null, status: 200 });

      const { backendApi } = await import('@/lib/api/backend-api-client');
      await backendApi.put('/users/profiles/1', { full_name: 'Updated' });

      expect(mockPut).toHaveBeenCalledWith('/users/profiles/1', { full_name: 'Updated' });
    });
  });

  describe('DELETE Operations', () => {
    it('should delete data with DELETE', async () => {
      mockDelete.mockResolvedValue({ data: null, status: 200 });

      const { backendApi } = await import('@/lib/api/backend-api-client');
      await backendApi.delete('/users/profiles/1');

      expect(mockDelete).toHaveBeenCalledWith('/users/profiles/1');
    });
  });
});
