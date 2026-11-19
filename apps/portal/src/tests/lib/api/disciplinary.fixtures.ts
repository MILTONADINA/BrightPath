import type { MockedFunction } from 'vitest';
/**
 * Tests for disciplinary.ts API service layer
 *
 * Mocks backendApi and tests each exported function.
 */

import { vi } from 'vitest';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

import { backendApi } from '@/lib/api/backendApi';

const mockGet: MockedFunction<typeof backendApi.get> = vi.mocked(backendApi.get);
const mockPost: MockedFunction<typeof backendApi.post> = vi.mocked(backendApi.post);
const mockPatch: MockedFunction<typeof backendApi.patch> = vi.mocked(backendApi.patch);

const pageResponse = <T,>(rows: T[], total = rows.length, page = 1) => ({
  data: {
    data: rows,
    meta: { total, page, limit: 100, hasMore: page * 100 < total },
  },
});
export { mockGet,mockPatch,mockPost,pageResponse };
