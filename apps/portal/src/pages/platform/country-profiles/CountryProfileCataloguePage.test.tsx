/** Feature 11 P5-44: the publication restates exactly what was read, once. */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CountryProfileCataloguePage from './CountryProfileCataloguePage';

const api = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

const STORED = {
  country_code: 'GH',
  version: 1,
  status: 'PROPOSAL',
  institution_types: ['secondary'],
  locales: ['en'],
  scripts: ['Latn'],
  direction: 'LTR',
  timezone_policy: {},
  calendar_policy: {},
  rules: { label_sets: [] },
  currencies: ['GHS'],
  device_envelope_ref: null,
  evidence_refs: {},
  evidenced_at: null,
};

beforeEach(() => {
  api.get.mockReset();
  api.put.mockReset();
  api.get.mockImplementation(async (url: string) => ({
    data: url.includes('/versions/') ? STORED : { items: [STORED], next_cursor: null },
  }));
});

describe('country profile catalogue', () => {
  it('restates the stored content, and keeps one intent through a lost answer', async () => {
    api.put.mockRejectedValueOnce({ code: 'ERR_NETWORK' }).mockResolvedValue({ data: STORED });
    render(<CountryProfileCataloguePage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Open GH v1' }));
    const publish = await screen.findByRole('button', { name: 'Publish as evidenced' });
    fireEvent.click(publish);
    await screen.findByRole('alert');
    fireEvent.click(publish);
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(2));
    const [first, second] = api.put.mock.calls;
    expect(first[0]).toBe('/platform/country-profiles/GH');
    const { intent_id, ...body } = first[1];
    const { country_code: _code, evidenced_at: _at, ...content } = STORED;
    expect(body).toEqual({ ...content, status: 'EVIDENCED' });
    expect(second[1].intent_id).toBe(intent_id);
    expect(second[2].headers['Idempotency-Key']).toBe(intent_id);
  });
});
