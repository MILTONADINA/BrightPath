/** Feature 11 P5-44: the publication restates exactly what was read, once. */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CountryProfileCataloguePage from './CountryProfileCataloguePage';

const api = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn(), post: vi.fn() }));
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

const REF = `country-evidence-record/10000000-0000-4000-8000-000000000001@sha256:${'a'.repeat(64)}`;
const RECORDS = [
  { id: '10000000-0000-4000-8000-000000000001', record_title: 'Census 2026', record_source: 'Statistics office', source_date: '2026-03-01', content_digest: 'a'.repeat(64), ref: REF, verified: false, drafted_by_me: false },
];

beforeEach(() => {
  api.get.mockReset();
  api.put.mockReset();
  api.post.mockReset();
  api.get.mockImplementation(async (url: string) => {
    if (url === '/platform/country-evidence-records') return { data: { items: RECORDS, next_cursor: null } };
    return { data: url.includes('/versions/') ? STORED : { items: [STORED], next_cursor: null } };
  });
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

describe('country profile evidence (b0101 AC1)', () => {
  it('has no typed reference: each claim and the envelope are picked from the records', async () => {
    api.put.mockResolvedValue({ data: STORED });
    const user = userEvent.setup();
    render(<CountryProfileCataloguePage />);
    await screen.findByText('Census 2026');
    expect(screen.queryByRole('textbox', { name: /evidence|envelope/i })).not.toBeInTheDocument();
    await user.click(screen.getByRole('combobox', { name: /^Country/ }));
    await user.click(screen.getByRole('option', { name: 'GH' }));
    await user.click(screen.getByRole('combobox', { name: /Device envelope evidence record/ }));
    await user.click(screen.getByRole('option', { name: /Census 2026/ }));
    await user.click(screen.getByRole('combobox', { name: /Evidence: locales/ }));
    await user.click(screen.getByRole('option', { name: /Census 2026/ }));
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Save proposal' }));
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    expect(api.put.mock.calls[0][1]).toMatchObject({ device_envelope_ref: REF, evidence_refs: { locales: [REF] } });
  }, 30_000);

  it('drafts a record, verifies another’s, and keeps one intent through a lost answer', async () => {
    api.post.mockRejectedValueOnce({ code: 'ERR_NETWORK' }).mockResolvedValue({ data: {} });
    const user = userEvent.setup();
    render(<CountryProfileCataloguePage />);
    const verify = await screen.findByRole('button', { name: 'Verify Census 2026' });
    await user.click(verify);
    await screen.findByRole('alert');
    await user.click(verify);
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(api.post.mock.calls[1]).toEqual(api.post.mock.calls[0]);
    await user.type(screen.getByRole('textbox', { name: 'Record title' }), 'New study');
    await user.type(screen.getByRole('textbox', { name: 'Record source' }), 'Ministry');
    fireEvent.change(screen.getByLabelText('Source date'), { target: { value: '2026-05-05' } });
    api.post.mockRejectedValueOnce({ code: 'ERR_NETWORK' });
    await user.click(screen.getByRole('button', { name: 'Save evidence record' }));
    await screen.findByRole('alert');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save evidence record' })).toBeEnabled());
    await user.click(screen.getByRole('button', { name: 'Save evidence record' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(4));
    expect(api.post.mock.calls[3]).toEqual(api.post.mock.calls[2]);
    expect(api.post.mock.calls[2][1]).toMatchObject({ record_title: 'New study', record_source: 'Ministry', source_date: '2026-05-05' });
  }, 30_000);

  it('says what is missing and offers no publication until nothing is', async () => {
    api.get.mockImplementation(async (url: string) => {
      if (url === '/platform/country-evidence-records') return { data: { items: [], next_cursor: null } };
      return {
        data: url.includes('/versions/')
          ? { ...STORED, publication_blockers: [{ claim: 'locales', problem: 'NOT_VERIFIED' }] }
          : { items: [STORED], next_cursor: null },
      };
    });
    render(<CountryProfileCataloguePage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Open GH v1' }));
    expect(await screen.findByRole('list', { name: 'Missing before publication' })).toHaveTextContent('locales');
    expect(screen.getByRole('button', { name: 'Publish as evidenced' })).toBeDisabled();
  });
});
