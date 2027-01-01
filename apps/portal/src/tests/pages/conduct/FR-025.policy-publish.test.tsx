/**
 * Feature 60 FR-025 on the routed screen: the menu entry follows the stored
 * school grant, the school is the acting one, and no identifier is typed.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  post: vi.fn(),
  get: vi.fn(),
  school: 'school-1',
  admitted: new Set<string>(),
}));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: state.get, post: state.post } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => state.school }),
}));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({
    status: 'ready',
    admitted: state.admitted,
    fetchedAtMs: Date.now(),
  }),
}));

import { filterNavigation } from '@/components/navigation/capability-projection/filterNavigation';
import { buildNavigationItems } from '@/hooks/useRoleNavigation/useRoleNavigation';
import PolicyVersionPage from '@/pages/conduct/authority/PolicyVersionPage';

const HREF = '/admin/conduct/policy';
const CAPABILITY = 'conduct.policy.publish';

const offered = (ids: string[]) =>
  filterNavigation(
    buildNavigationItems(() => true, 'development'),
    { status: 'ready', admitted: new Set(ids), fetchedAtMs: Date.now() },
    { mode: 'development' }
  ).items.map((item) => item.href);

const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const save = () => fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
const open = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const page = () => (
    <QueryClientProvider client={client}>
      <PolicyVersionPage />
    </QueryClientProvider>
  );
  return { ...render(page()), again: page };
};
const draftRow = (id: string, may_publish: boolean) => ({
  id,
  version: 1,
  jurisdiction: id.toUpperCase(),
  effective_from: '2027-01-05T00:00:00.000Z',
  effective_until: null,
  appeal_window_days: 14,
  proof_standard: null,
  aggregate_min_cell_size: null,
  allowed_outcome_types: [],
  drafted_at: '2027-01-01T00:00:00.000Z',
  may_publish,
  published: false,
});
const drafts = (rows: object[]) =>
  state.get.mockResolvedValue({ data: { data: rows, nextCursor: null } });

beforeEach(() => {
  state.post.mockReset().mockResolvedValue({ data: { id: 'x' } });
  state.admitted = new Set([CAPABILITY]);
  state.school = 'school-1';
  state.get.mockReset();
  drafts([]);
});

describe('conduct policy screen', () => {
  it('has a menu entry for a stored holder and nobody else', () => {
    expect(offered([CAPABILITY])).toContain(HREF);
    expect(offered(['BP-GRANT-ISSUE-001'])).not.toContain(HREF);
  });

  it('refuses a person without the grant', () => {
    state.admitted = new Set();
    open();
    expect(screen.getByRole('alert')).toHaveTextContent('You cannot open this page.');
    expect(screen.queryByRole('button', { name: 'Save draft' })).toBeNull();
  });

  it('drafts for the acting school, typing no identifier', async () => {
    open();
    expect(screen.queryByLabelText(/\bid\b/i)).toBeNull();
    type(/^Jurisdiction/, 'KE');
    type(/^In force from/, '2027-01-05');
    type(/^Appeal window/, '14');
    type(/^Permitted outcome types/, 'counselling\n\nsuspension ');
    save();
    await waitFor(() => expect(state.post).toHaveBeenCalledTimes(1));
    expect(state.post).toHaveBeenCalledWith(
      '/disciplinary/conduct-policy-drafts',
      {
        intent_id: expect.any(String),
        organization_id: 'school-1',
        jurisdiction: 'KE',
        effective_from: new Date('2027-01-05T00:00:00').toISOString(),
        appeal_window_days: 14,
        allowed_outcome_types: ['counselling', 'suspension'],
      },
      { headers: { 'Idempotency-Key': expect.any(String) } }
    );
    expect(
      await screen.findByText('Draft saved. A second person publishes it.')
    ).toBeInTheDocument();
  });

  it('FR-027 retries the same content with the same intent', async () => {
    state.post.mockRejectedValueOnce({ response: { status: 500, data: {} } });
    open();
    type(/^Jurisdiction/, 'KE');
    type(/^In force from/, '2027-01-05');
    save();
    await screen.findByRole('alert');
    save();
    await waitFor(() => expect(state.post).toHaveBeenCalledTimes(2));
    expect(state.post.mock.calls[1][1].intent_id).toBe(state.post.mock.calls[0][1].intent_id);
  });

  it.each([
    [{ response: { status: 500, data: {} } }, 'Could not save. Try again.'],
    [
      { response: { status: 403, data: { code: 'SECURITY.STEP_UP.REQUIRED' } } },
      'Confirm your sign-in with your second factor, then try again.',
    ],
    [
      { response: { status: 503, data: { code: 'RELEASE_AUTHORITY_UNAVAILABLE' } } },
      "This is not available in your school's release.",
    ],
  ])('announces a refused save', async (error, message) => {
    state.post.mockRejectedValue(error);
    open();
    type(/^Jurisdiction/, 'KE');
    type(/^In force from/, '2027-01-05');
    save();
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
  });

  it('publishes only the draft offered, as the version read, for the acting school', async () => {
    drafts([draftRow('ke', true), draftRow('ug', false)]);
    open();
    const offered = await screen.findAllByRole('button', { name: /^Publish:/ });
    expect(offered).toHaveLength(1);
    fireEvent.click(offered[0]);
    await waitFor(() => expect(state.post).toHaveBeenCalledTimes(1));
    expect(state.post).toHaveBeenCalledWith(
      '/disciplinary/conduct-policy-versions',
      {
        intent_id: expect.any(String),
        organization_id: 'school-1',
        draft_id: 'ke',
        expected_version: 1,
      },
      { headers: { 'Idempotency-Key': expect.any(String) } }
    );
    expect(await screen.findByText('Policy version published.')).toBeInTheDocument();
  });

  it('retries a failed publication with the same intent', async () => {
    drafts([draftRow('ke', true)]);
    state.post.mockRejectedValueOnce({ response: { status: 500, data: {} } });
    open();
    fireEvent.click(await screen.findByRole('button', { name: /^Publish:/ }));
    await screen.findByRole('alert');
    fireEvent.click(screen.getByRole('button', { name: /^Publish:/ }));
    await waitFor(() => expect(state.post).toHaveBeenCalledTimes(2));
    expect(state.post.mock.calls[1][1].intent_id).toBe(state.post.mock.calls[0][1].intent_id);
  });

  it('carries no draft or typed field across a school switch', async () => {
    drafts([draftRow('ke', true)]);
    const page = open();
    await screen.findByRole('button', { name: /^Publish:/ });
    type(/^Jurisdiction/, 'KE');
    drafts([]);
    state.school = 'school-2';
    page.rerender(page.again());
    await screen.findByText('No drafts yet.');
    expect(screen.getByLabelText(/^Jurisdiction/)).toHaveValue('');
    expect(screen.queryByRole('button', { name: /^Publish:/ })).toBeNull();
  });
});
