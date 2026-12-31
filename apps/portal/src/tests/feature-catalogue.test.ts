import { expect, it, vi } from 'vitest';
import { saveCatalogue } from '@/lib/api/feature-catalogue';

const post = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post } }));

it('J111 sends an explicit zero with currency and retries both writes with their original intent', async () => {
  const draft = {
    action: 'OFFER', key: 'reports', name: 'Reports', kind: 'Module',
    reason: 'Include reports', base_price: '0.00', currency: 'KES',
  } as const;
  const row = {
    ...draft, id: 'draft-1', version: 1, latest: true, description: null,
    drafted_by: 'maker', drafted_at: 'today', published_by: null, published_at: null,
  };
  for (const [change, intent, path, response] of [
    [draft, 'idem-0001', '/platform/feature-catalogue', row],
    [row.id, 'idem-0002', '/platform/feature-catalogue/draft-1/publications',
      { ...row, published_by: 'checker', published_at: 'today' }],
  ] as const) {
    post.mockReset();
    const refusal = { response: { status: 403, data: { error: { code: 'AUTH.ELEVATION.REQUIRED' } } } };
    post.mockRejectedValueOnce(refusal).mockResolvedValueOnce({ data: response });
    await expect(saveCatalogue(change, intent)).rejects.toBe(refusal);
    await expect(saveCatalogue(change, intent)).resolves.toEqual(response);
    expect(post).toHaveBeenCalledTimes(2);
    for (const [url, body, options] of post.mock.calls) {
      expect(url).toBe(path);
      expect(body).toEqual({ ...(typeof change === 'string' ? {} : draft), intent_id: intent });
      expect(options.headers['Idempotency-Key']).toBe(intent);
    }
  }
});
