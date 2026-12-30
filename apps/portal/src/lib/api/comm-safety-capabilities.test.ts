import { describe, expect, it, vi } from 'vitest';
import { backendApi } from './backendApi';
import { fetchCommCapabilities } from './comm-safety';

vi.mock('./backendApi', () => ({ backendApi: { get: vi.fn() } }));

describe('communication capability projection without a backend handler', () => {
  it('keeps controls absent without sending an unimplemented request', async () => {
    expect(await fetchCommCapabilities('school-1')).toEqual(new Set());
    expect(await fetchCommCapabilities(null)).toEqual(new Set());
    expect(backendApi.get).not.toHaveBeenCalled();
  });
});
