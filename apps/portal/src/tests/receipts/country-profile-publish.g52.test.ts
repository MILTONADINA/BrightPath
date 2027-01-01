/**
 * G5.2 / INV-VERIFY-191, feature 11: the country-profile publication. An
 * unknown outcome and a coded refusal both keep the intent of that exact
 * version, so the same act sent again is one intent; a success or changed
 * content starts a new one.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ put: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

import { publishProfile, type ProfileContent } from '@/pages/platform/country-profiles/api';

const answered = (status: number, data: unknown = {}) => ({ response: { status, data } });
const sentKeys = () => api.put.mock.calls.map((call) => call[2].headers['Idempotency-Key']);
const content = (version: number): ProfileContent => ({
  version,
  institution_types: [],
  locales: ['en'],
  scripts: ['Latn'],
  direction: 'LTR',
  timezone_policy: {},
  calendar_policy: {},
  rules: {},
  currencies: ['GHS'],
  device_envelope_ref: null,
  evidence_refs: {},
});

describe('country profile publication receipts (G5.2)', () => {
  beforeEach(() => {
    api.put.mockReset();
    api.put.mockResolvedValue({ data: {} });
  });

  it.each([
    ['a 503', 1, answered(503)],
    ['a 408', 2, answered(408)],
    ['no answer', 3, Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' })],
    ['a coded 404', 4, answered(404, { error: { code: 'RESOURCE.NOT_FOUND' } })],
  ])('after %s the same version is sent with the same intent', async (_name, version, failure) => {
    api.put.mockRejectedValueOnce(failure);
    await expect(publishProfile('GH', 'EVIDENCED', content(version))).rejects.toBe(failure);
    await publishProfile('GH', 'EVIDENCED', content(version));
    const [first, retry] = sentKeys();
    expect(retry).toBe(first);
    expect(api.put.mock.calls[1][1].intent_id).toBe(api.put.mock.calls[0][1].intent_id);
  });

  it('starts a new intent for other content and after a success', async () => {
    api.put.mockRejectedValueOnce(answered(503));
    await expect(publishProfile('GH', 'PROPOSAL', content(7))).rejects.toBeDefined();
    await publishProfile('GH', 'PROPOSAL', content(8));
    await publishProfile('GH', 'PROPOSAL', content(8));
    expect(new Set(sentKeys()).size).toBe(3);
  });
});
