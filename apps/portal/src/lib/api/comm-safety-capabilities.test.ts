import { beforeEach, describe, expect, it, vi } from 'vitest';
import { backendApi } from './backendApi';
import { fetchCommCapabilities } from './comm-safety';

vi.mock('./backendApi', () => ({ backendApi: { get: vi.fn() } }));

describe('communication capability projection (FR-027)', () => {
  beforeEach(() => vi.mocked(backendApi.get).mockReset());

  it('returns what the server says is held and what it could not answer', async () => {
    vi.mocked(backendApi.get).mockResolvedValue({
      data: { capabilities: ['communication.outbox.read'], undetermined: ['communication.report'] },
    } as never);
    const answer = await fetchCommCapabilities('school-1');
    expect([...answer.capabilities]).toEqual(['communication.outbox.read']);
    expect([...answer.undetermined]).toEqual(['communication.report']);
    expect(backendApi.get).toHaveBeenCalledWith('/communication/capabilities', {
      params: { organization_id: 'school-1' },
    });
  });

  it('refuses an answer without a capability list instead of reading it as none', async () => {
    vi.mocked(backendApi.get).mockResolvedValue({ data: {} } as never);
    await expect(fetchCommCapabilities('school-1')).rejects.toThrow('could not be checked');
  });
});
