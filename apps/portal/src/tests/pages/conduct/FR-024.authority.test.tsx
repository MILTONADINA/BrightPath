/**
 * Feature 60 FR-023 / FR-024 and FR-022 on the routed screens: the menu entry
 * follows the duty the server answers, lists and ceremonies use the published
 * operations, and nothing is typed as an identifier.
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), admitted: new Set<string>() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: state.get, post: state.post } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => 'school-1' }),
}));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({ status: 'ready', admitted: state.admitted, fetchedAtMs: Date.now() }),
}));

import { filterNavigation } from '@/components/navigation/capability-projection/filterNavigation';
import { buildNavigationItems } from '@/hooks/useRoleNavigation/useRoleNavigation';
import PurposeGrantsPage from '@/pages/conduct/authority/PurposeGrantsPage';
import SafetyAssignmentsPage from '@/pages/conduct/authority/SafetyAssignmentsPage';

const GRANTS = '/admin/conduct/purpose-grants';
const ASSIGNMENTS = '/admin/conduct/safety-assignments';
const GRANT_DUTY = 'BP-CONDUCT-PURPOSE-GRANT-READ-001:APPROVE';
const SAFETY_DUTY = 'BP-CONDUCT-SAFETY-ASSIGNMENT-READ-001:APPROVE';
const BASE = '/disciplinary/conduct';
const mandate = { authority_grant_id: 'nom-1', authority_version: 2, policy_version_id: 'pol-1', mfa_required: false };
const grant = {
  id: 'g1', principal_id: 'p1', principal_name: 'Given Recipient', partition: 'witness',
  reason_code: 'school_policy', version: 3, created_at: '2026-01-01T00:00:00.000Z',
  expires_at: null, withdrawn_at: null, renewed: false,
};
const assignment = {
  id: 'a1', user_id: 'p1', user_name: 'Given Recipient', capability: 'conduct_safety_authority',
  version: 4, granted_at: '2026-01-01T00:00:00.000Z', revoked_at: null,
};

const serve = (ceremony: typeof mandate | null = mandate) =>
  state.get.mockImplementation(async (url: string) => {
    if (url === `${BASE}/schools/school-1/purpose-grants`)
      return { data: { data: [grant], nextCursor: null, ceremony } };
    if (url === `${BASE}/schools/school-1/safety-assignments`)
      return { data: { data: [assignment], nextCursor: null, ceremonies: { safety: ceremony, retention: null } } };
    if (url === `${BASE}/schools/school-1/authority-candidates`)
      return { data: { data: [{ id: 'p2', name: 'Chosen Person' }], nextCursor: null } };
    const draft = { version: 1, partition: 'appeal', learner_name: null, expires_at: null };
    if (url === `${BASE}/schools/school-1/assignment-drafts`)
      return { data: { data: [
        { ...draft, id: 'd1', person_name: 'Other Draft', may_decide: true },
        { ...draft, id: 'd2', person_name: 'Own Draft', may_decide: false },
      ], nextCursor: null } };
    if (url === `${BASE}/schools/school-1/grant-records`)
      return { data: { data: [{ id: 'i1', label: 'Amani Test, 2026-12-01' }], nextCursor: null } };
    if (url === `${BASE}/schools/school-1/measure-responsibilities`)
      return { data: { data: [], nextCursor: null } };
    throw new Error(`unexpected ${url}`);
  });

const show = (page: React.ReactElement) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>{page}</MemoryRouter>
    </QueryClientProvider>,
  );

beforeEach(() => {
  state.get.mockReset();
  state.post.mockReset().mockResolvedValue({ data: { id: 'x', version: 1 } });
  state.admitted = new Set([GRANT_DUTY, SAFETY_DUTY]);
});

describe.each([
  [GRANTS, GRANT_DUTY],
  [ASSIGNMENTS, SAFETY_DUTY],
])('menu entry %s', (href, duty) => {
  const offered = (ids: string[]) =>
    filterNavigation(
      buildNavigationItems(() => true, 'development'),
      { status: 'ready', admitted: new Set(ids), fetchedAtMs: Date.now() },
      { mode: 'development' },
    ).items.map((item) => item.href);

  it('is offered to the named person and nobody else', () => {
    expect(offered([duty])).toContain(href);
    expect(offered(['BP-GRANT-ISSUE-001'])).not.toContain(href);
  });
});

describe('purpose grants screen', () => {
  it('shows a failed read as failed, with a retry', async () => {
    state.get.mockRejectedValue({ response: { status: 500, data: {} } });
    show(<PurposeGrantsPage />);
    expect(await screen.findByText('Could not load. Try again.')).toBeInTheDocument();
    serve();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText(/Given Recipient/)).toBeInTheDocument();
  });

  it('withdraws with the mandate the read answered', async () => {
    serve();
    show(<PurposeGrantsPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Withdraw: Given Recipient' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(state.post).toHaveBeenCalledTimes(1));
    const [url, body, config] = state.post.mock.calls[0];
    expect(url).toBe(`${BASE}/purpose-grants/g1/withdrawals`);
    expect(body).toMatchObject({
      organization_id: 'school-1', authority_grant_id: 'nom-1', expected_authority_version: 2,
      policy_version_id: 'pol-1', expected_version: 3, reason_code: 'school_policy',
    });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('drafts for a second person with a chosen person, and says when the release refuses it', async () => {
    serve();
    state.post.mockRejectedValue({ response: { status: 404, data: { code: 'RELEASE.OPERATION.DISABLED' } } });
    show(<PurposeGrantsPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'New draft' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.mouseDown(await within(dialog).findByRole('combobox', { name: /Person/ }));
    fireEvent.click(await screen.findByRole('option', { name: 'Chosen Person' }));
    const ends = within(dialog).getByLabelText(/Ends/);
    const save = within(dialog).getByRole('button', { name: 'Save draft' });
    for (const value of ['2030-06-30T12:00', '2030-07-01T12:00', '2030-06-30T12:00']) {
      fireEvent.change(ends, { target: { value } });
      await waitFor(() => expect(save).toBeEnabled());
      fireEvent.click(save);
      await waitFor(() => expect(save).toBeEnabled());
    }
    await waitFor(() => expect(state.post).toHaveBeenCalledTimes(3));
    const [first, second, undone] = state.post.mock.calls.map((call) => call[1] as { intent_id: string });
    expect(state.post.mock.calls[0][0]).toBe(`${BASE}/schools/school-1/assignment-drafts`);
    expect(first).toMatchObject({ kind: 'PURPOSE', principal_id: 'p2', partition: 'allegation' });
    expect(first).not.toHaveProperty('incident_id');
    expect(second.intent_id).not.toBe(first.intent_id);
    expect(undone.intent_id).toBe(first.intent_id);
    expect(within(dialog).getByText("This is not available in your school's release.")).toBeInTheDocument();
  });

  it('limits a draft to one picked record, and to none by default', async () => {
    serve();
    show(<PurposeGrantsPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'New draft' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.mouseDown(await within(dialog).findByRole('combobox', { name: /Person/ }));
    fireEvent.click(await screen.findByRole('option', { name: 'Chosen Person' }));
    fireEvent.change(within(dialog).getByLabelText(/Ends/), { target: { value: '2030-06-30T12:00' } });
    fireEvent.mouseDown(within(dialog).getByRole('combobox', { name: /Records covered/ }));
    fireEvent.click(await screen.findByRole('option', { name: 'Only Amani Test, 2026-12-01' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(state.post).toHaveBeenCalledTimes(1));
    expect(state.post.mock.calls[0][1]).toMatchObject({ kind: 'PURPOSE', incident_id: 'i1' });
  });

  it('approves the version read, and offers no approval of one’s own draft', async () => {
    serve();
    show(<PurposeGrantsPage />);
    fireEvent.click(await screen.findByRole('button', { name: /^Approve: Other Draft/ }));
    await waitFor(() => expect(state.post).toHaveBeenCalledTimes(1));
    expect(state.post.mock.calls[0][0]).toBe(`${BASE}/schools/school-1/assignment-drafts/d1/approvals`);
    expect(state.post.mock.calls[0][1]).toMatchObject({ expected_version: 1 });
    expect(screen.queryByRole('button', { name: /^Approve: Own Draft/ })).not.toBeInTheDocument();
  });

  it('offers no change without a mandate and policy', async () => {
    serve(null);
    show(<PurposeGrantsPage />);
    expect(await screen.findByText(/Given Recipient/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Grant access' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Withdraw/ })).not.toBeInTheDocument();
  });

  it('reads nothing without the duty', () => {
    state.admitted = new Set();
    show(<PurposeGrantsPage />);
    expect(screen.getByRole('alert')).toHaveTextContent('You cannot open this page.');
    expect(state.get).not.toHaveBeenCalled();
  });
});

describe('safety assignments screen', () => {
  it('revokes a live assignment with its version', async () => {
    serve();
    show(<SafetyAssignmentsPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Revoke: Given Recipient' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(state.post).toHaveBeenCalledTimes(1));
    expect(state.post.mock.calls[0][0]).toBe(`${BASE}/safety-assignments/a1/revocations`);
    expect(state.post.mock.calls[0][1]).toMatchObject({ expected_version: 4, authority_grant_id: 'nom-1' });
  });

  it('appoints a safety authority to a chosen person', async () => {
    serve();
    show(<SafetyAssignmentsPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Appoint' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.mouseDown(await within(dialog).findByRole('combobox', { name: /Person/ }));
    fireEvent.click(await screen.findByRole('option', { name: 'Chosen Person' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(state.post).toHaveBeenCalledTimes(1));
    expect(state.post.mock.calls[0][0]).toBe(`${BASE}/safety-assignments`);
    expect(state.post.mock.calls[0][1]).toMatchObject({
      principal_id: 'p2', capability: 'conduct_safety_authority', expected_version: 0,
    });
  });
});
