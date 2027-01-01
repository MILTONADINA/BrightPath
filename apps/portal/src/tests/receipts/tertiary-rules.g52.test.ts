/**
 * G5.2 / INV-VERIFY-191, feature 86 (J148, J149): the rule and definition
 * writes. An unknown outcome and a coded refusal both keep the intent of that
 * exact content; a success or a changed content starts a new one.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: api }));

import { ruleWriter } from '@/pages/tertiary-attendance/rules/ruleWrite';

const answered = (status: number, data: unknown = {}) => ({ response: { status, data } });
const sentKeys = () => api.request.mock.calls.map((call) => call[0].headers['Idempotency-Key']);

describe('attendance rule write receipts (G5.2)', () => {
  beforeEach(() => {
    api.request.mockReset();
    api.request.mockResolvedValue({ data: {} });
  });

  it.each([
    ['a 503', answered(503)],
    ['a 408', answered(408)],
    ['no answer', Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' })],
    ['a coded 409', answered(409, { error: { code: 'RESOURCE.CONFLICT' } })],
  ])('after %s the same content is sent with the same intent', async (name, failure) => {
    const write = ruleWriter();
    const body = { organization_id: 'school', reason: name };
    api.request.mockRejectedValueOnce(failure);
    await expect(write('publish', body, 'draft')).rejects.toBe(failure);
    await write('publish', body, 'draft');
    const [first, retry] = sentKeys();
    expect(retry).toBe(first);
    expect(api.request.mock.calls[1][0]).toMatchObject({
      url: '/tertiary/attendance-rules/drafts/draft/publication',
      data: { ...body, intent_id: first },
    });
  });

  it('keeps an undone edit on its intent and starts a new one after a success', async () => {
    const write = ruleWriter();
    api.request.mockRejectedValueOnce(answered(503)).mockRejectedValueOnce(answered(503));
    await expect(write('draftEngagement', { organization_id: 'a' })).rejects.toBeDefined();
    await expect(write('draftEngagement', { organization_id: 'b' })).rejects.toBeDefined();
    await write('draftEngagement', { organization_id: 'a' });
    await write('draftEngagement', { organization_id: 'a' });
    const [a, b, undone, fresh] = sentKeys();
    expect(b).not.toBe(a);
    expect(undone).toBe(a);
    expect(fresh).not.toBe(a);
  });
});
