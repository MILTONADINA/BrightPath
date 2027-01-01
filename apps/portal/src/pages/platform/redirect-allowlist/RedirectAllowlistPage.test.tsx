/** Feature 33 FR-032 AC-005: the operator screen of the redirect allowlist. */
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), purposes: [] as string[] }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get: api.get, post: api.post } }));
vi.mock('@/components/web-session/useStepUp', () => ({
  useStepUp: () => ({
    runWithStepUp: (purpose: string, run: () => Promise<unknown>) => {
      api.purposes.push(purpose);
      return run();
    },
  }),
}));

import RedirectAllowlistPage from './RedirectAllowlistPage';

const BASE = '/platform/redirect-allowlist';
const page = (data: unknown[]) => ({ data: { data, has_more: false, next_cursor: null } });
const draft = {
  id: 'draft-new', surface: 'portal', origins: ['https://b.example.org'], base_version: 1,
  reason: 'new domain', drafted_by: 'person-1', created_at: '2026-12-31T00:00:00.000Z',
};
const older = { ...draft, id: 'draft-older', reason: 'earlier try' };
const stale = { ...draft, id: 'draft-old', base_version: 0, reason: 'first list' };
const version = {
  id: 'version-1', draft_id: 'draft-old', surface: 'portal', version: 1,
  approved_by: 'person-2', reason: 'approved', published_at: '2026-12-30T00:00:00.000Z',
};

function serve(overrides: Record<string, unknown> = {}) {
  api.get.mockImplementation(async (url: string) => {
    const answers: Record<string, unknown> = {
      [`${BASE}/in-force`]: { data: { available: true, origins: ['https://a.example.org'] } },
      [`${BASE}/drafts`]: page([draft, older, stale]),
      [`${BASE}/versions`]: page([version]),
      ...overrides,
    };
    const answer = answers[url];
    if (answer instanceof Error) throw answer;
    return answer;
  });
}

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RedirectAllowlistPage />
    </QueryClientProvider>,
  );

beforeEach(() => {
  api.get.mockReset();
  api.post.mockReset().mockResolvedValue({ data: {} });
  api.purposes.length = 0;
});

describe('RedirectAllowlistPage', () => {
  it('reads the chosen surface and shows the origins in force', async () => {
    serve();
    show();
    expect(await screen.findByText('https://a.example.org')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('combobox', { name: 'Surface' }));
    await userEvent.click(screen.getByRole('option', { name: 'Marketing website' }));
    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith(`${BASE}/in-force`, { params: { surface: 'marketing' } }),
    );
  });

  it.each(['in-force', 'drafts', 'versions'])('shows a failed %s read as a failure, never as empty', async (part) => {
    serve({ [`${BASE}/${part}`]: new Error('network') });
    show();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Could not load. Try again.');
    expect(screen.queryByText(/No published list|No drafts|No versions/)).not.toBeInTheDocument();
    serve();
    await userEvent.click(within(alert).getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });

  it('says so when the release does not offer the function', async () => {
    const off = Object.assign(new Error('off'), {
      response: { status: 503, data: { error: { code: 'RELEASE_AUTHORITY_UNAVAILABLE' } } },
    });
    serve({ [`${BASE}/in-force`]: off, [`${BASE}/drafts`]: off, [`${BASE}/versions`]: off });
    show();
    expect(await screen.findByText("This is not available in your school's release.")).toBeInTheDocument();
  });

  it('saves a draft of the listed origins after a step-up', async () => {
    serve();
    show();
    await screen.findByText('https://a.example.org');
    await userEvent.type(screen.getByLabelText(/Allowed origins/), 'https://a.example.org\n\nhttps://c.example.org ');
    await userEvent.type(screen.getByLabelText(/Why this list changes/), 'add c');
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(api.post).toHaveBeenCalled());
    const [url, body] = api.post.mock.calls[0];
    expect(url).toBe(`${BASE}/drafts`);
    expect(body).toMatchObject({
      surface: 'portal', reason: 'add c',
      origins: ['https://a.example.org', 'https://c.example.org'],
    });
    expect(body.intent_id).toMatch(/^[0-9a-f-]{36}$/);
    expect(api.purposes).toEqual(['PLATFORM_ROLE_GRANT']);
  });

  it('publishes a draft picked from the list, offering no stale draft', async () => {
    serve();
    show();
    await userEvent.click(await screen.findByRole('combobox', { name: 'Draft to publish' }));
    expect(screen.getAllByRole('option')).toHaveLength(1);
    await userEvent.click(screen.getByRole('option', { name: /new domain/ }));
    await userEvent.type(screen.getByLabelText(/Approval note/), 'checked');
    await userEvent.click(screen.getByRole('button', { name: 'Publish' }));
    await waitFor(() => expect(api.post).toHaveBeenCalled());
    expect(api.post.mock.calls[0][0]).toBe(`${BASE}/drafts/draft-new/publish`);
    expect(api.post.mock.calls[0][1]).toMatchObject({ reason: 'checked', base_version: 1 });
  });

  it('saves the same list as a new intent once a newer version is published', async () => {
    serve();
    api.post.mockImplementation(async () => {
      // Another operator publishes: the draft just saved is now stale.
      serve({ [`${BASE}/versions`]: page([{ ...version, id: 'version-2', version: 2, reason: 'newer' }]) });
      return { data: {} };
    });
    show();
    await screen.findByText('https://a.example.org');
    await userEvent.type(screen.getByLabelText(/Allowed origins/), 'https://c.example.org');
    await userEvent.type(screen.getByLabelText(/Why this list changes/), 'add c');
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await screen.findByText(/: newer$/);
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(api.post.mock.calls[1][1].intent_id).not.toBe(api.post.mock.calls[0][1].intent_id);
  });

  it('resends an unchanged draft under the same intent', async () => {
    serve();
    api.post.mockRejectedValue(new Error('network'));
    show();
    await screen.findByText('https://a.example.org');
    await userEvent.type(screen.getByLabelText(/Allowed origins/), 'https://c.example.org');
    await userEvent.type(screen.getByLabelText(/Why this list changes/), 'add c');
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await screen.findByRole('alert');
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(api.post.mock.calls[1][1].intent_id).toBe(api.post.mock.calls[0][1].intent_id);
  });

  it('ends an address picked from the list in force, after a step-up', async () => {
    serve();
    show();
    await userEvent.click(await screen.findByRole('combobox', { name: 'Address to end' }));
    await userEvent.click(screen.getByRole('option', { name: 'https://a.example.org' }));
    await userEvent.type(screen.getByLabelText(/Why it ends/), 'retired');
    await userEvent.click(screen.getByRole('button', { name: 'End address' }));
    expect(await screen.findByText('Address ended.')).toBeInTheDocument();
    expect(api.post.mock.calls[0][0]).toBe(`${BASE}/endings`);
    expect(api.post.mock.calls[0][1]).toMatchObject({
      surface: 'portal', origin: 'https://a.example.org', reason: 'retired',
    });
    expect(api.purposes).toEqual(['PLATFORM_ROLE_GRANT']);
  });

  it('keeps one intent for one content, also after an edit is undone', async () => {
    serve();
    api.post.mockRejectedValue(new Error('network'));
    show();
    await screen.findByText('https://a.example.org');
    const reason = screen.getByLabelText(/Why this list changes/);
    const save = () => userEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await userEvent.type(screen.getByLabelText(/Allowed origins/), 'https://c.example.org');
    await userEvent.type(reason, 'add c');
    await save();
    await screen.findByRole('alert');
    await userEvent.type(reason, 'x');
    await save();
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    await userEvent.type(reason, '{backspace}');
    await save();
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(3));
    expect(api.post.mock.calls[2][1].intent_id).toBe(api.post.mock.calls[0][1].intent_id);
  });

  it('tells the drafter that another operator must publish', async () => {
    serve();
    api.post.mockRejectedValue({ response: { status: 403, data: { error: { code: 'SECURITY.VERSION.SELF_APPROVAL' } } } });
    show();
    await userEvent.click(await screen.findByRole('combobox', { name: 'Draft to publish' }));
    await userEvent.click(screen.getByRole('option', { name: /new domain/ }));
    await userEvent.type(screen.getByLabelText(/Approval note/), 'mine');
    await userEvent.click(screen.getByRole('button', { name: 'Publish' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('A different operator must publish this draft.');
  });
});
