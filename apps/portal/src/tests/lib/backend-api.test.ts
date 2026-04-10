import { describe, it, expect, vi } from 'vitest';

// Mock the actual backend-api-client so backendApi is a known object
const mockBackendApi = {
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  delete: vi.fn(),
  patch: vi.fn(),
};

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: mockBackendApi,
}));

describe('backend-api (re-export module)', () => {
  it('re-exports backendApi from api/backend-api-client', async () => {
    const { backendApi } = await import('@/lib/backend-api');
    expect(backendApi).toBeDefined();
  });

  it('backendApi is the same reference as the source module export', async () => {
    const { backendApi: fromReExport } = await import('@/lib/backend-api');
    const { backendApi: fromSource } = await import('@/lib/api/backend-api-client');
    expect(fromReExport).toBe(fromSource);
  });

  it('backendApi exposes a get method', async () => {
    const { backendApi } = await import('@/lib/backend-api');
    expect(typeof backendApi.get).toBe('function');
  });

  it('backendApi exposes a post method', async () => {
    const { backendApi } = await import('@/lib/backend-api');
    expect(typeof backendApi.post).toBe('function');
  });

  it('backendApi exposes a put method', async () => {
    const { backendApi } = await import('@/lib/backend-api');
    expect(typeof backendApi.put).toBe('function');
  });

  it('backendApi exposes a delete method', async () => {
    const { backendApi } = await import('@/lib/backend-api');
    expect(typeof backendApi.delete).toBe('function');
  });

  it('backendApi exposes a patch method', async () => {
    const { backendApi } = await import('@/lib/backend-api');
    expect(typeof backendApi.patch).toBe('function');
  });
});
