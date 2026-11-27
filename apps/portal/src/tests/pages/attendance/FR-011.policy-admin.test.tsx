/**
 * Row FR-011 (BP-ATTENDANCE-POLICY-001; FR-012; Blueprint Reconciliation C11).
 * The policy admin page drafts and publishes one version at a time with stable
 * intents, refuses a duplicate configured_session_id before any request, shows
 * the current version (or that none is published), and offers no default
 * status and no bulk-present control.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({
  getCurrentPolicy: vi.fn(),
  listPolicies: vi.fn(),
  createPolicyDraft: vi.fn(),
  publishPolicy: vi.fn(),
}));

vi.mock('@/lib/api/attendance-configured', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api/attendance-configured')>(
    '@/lib/api/attendance-configured',
  );
  return { ...actual, ...api };
});

import AttendancePolicyAdmin from '@/pages/attendance/AttendancePolicyAdmin';

const VERSION_1 = {
  id: '55555555-5555-4555-8555-555555555555',
  version_no: 1,
  status: 'published' as const,
  configuration: { sessions: [{ id: 'morning' }], statuses: ['PRESENT', 'ABSENT'] },
  published_by: 'u1',
  published_at: '2026-11-10T07:00:00Z',
  created_at: '2026-11-10T06:00:00Z',
};
const DRAFT_2 = {
  ...VERSION_1,
  id: '55555555-5555-4555-8555-000000000002',
  version_no: 2,
  status: 'draft' as const,
  published_by: null,
  published_at: null,
};

const networkError = () =>
  Object.assign(new Error('Network Error'), { isAxiosError: true, response: undefined });

const renderPage = () =>
  render(
    <MemoryRouter>
      <AttendancePolicyAdmin />
    </MemoryRouter>,
  );

const fillDraft = (sessions: string, statuses: string[]) => {
  fireEvent.change(screen.getByLabelText('Configured sessions'), { target: { value: sessions } });
  for (const s of statuses) fireEvent.click(screen.getByLabelText(s));
};

describe('FR-011 attendance policy admin', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.getCurrentPolicy.mockResolvedValue(VERSION_1);
    api.listPolicies.mockResolvedValue({
      data: [DRAFT_2, VERSION_1],
      meta: { limit: 20, hasMore: false, nextCursor: null },
    });
  });

  it('shows the current published version', async () => {
    renderPage();
    expect(await screen.findByTestId('current-policy')).toHaveTextContent('Version 1');
  });

  it('says plainly when no policy is published (there is no default policy)', async () => {
    api.getCurrentPolicy.mockResolvedValue(null);
    renderPage();
    expect(await screen.findByTestId('no-current-policy')).toBeInTheDocument();
  });

  it('offers no default status, no pre-checked status and no bulk-present control', async () => {
    renderPage();
    await screen.findByTestId('current-policy');
    expect(screen.queryByText(/mark all/i)).toBeNull();
    expect(screen.queryByLabelText(/bulk/i)).toBeNull();
    expect(screen.queryByLabelText(/default/i)).toBeNull();
    for (const label of ['Present', 'Absent', 'Excused']) {
      expect(screen.getByLabelText(label)).not.toBeChecked();
    }
  });

  it('refuses a duplicate configured_session_id before sending anything', async () => {
    renderPage();
    await screen.findByTestId('current-policy');
    fillDraft('morning, morning', ['Present']);
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));

    expect(await screen.findByTestId('draft-errors')).toHaveTextContent('only once');
    expect(api.createPolicyDraft).not.toHaveBeenCalled();
  });

  it('retries a failed draft with the same intent, then saves exactly the school configuration', async () => {
    api.createPolicyDraft.mockRejectedValueOnce(networkError()).mockResolvedValueOnce(DRAFT_2);
    renderPage();
    await screen.findByTestId('current-policy');
    fillDraft('morning, afternoon', ['Present', 'Absent']);

    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(api.createPolicyDraft).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(api.createPolicyDraft).toHaveBeenCalledTimes(2));

    const [firstIntent, config] = api.createPolicyDraft.mock.calls[0];
    expect(api.createPolicyDraft.mock.calls[1][0]).toBe(firstIntent);
    expect(config).toEqual({
      sessions: [{ id: 'morning' }, { id: 'afternoon' }],
      statuses: ['PRESENT', 'ABSENT'],
    });
  });

  it('publishes only drafts and reuses the publish intent on retry', async () => {
    api.publishPolicy
      .mockRejectedValueOnce(networkError())
      .mockResolvedValueOnce({ ...DRAFT_2, status: 'published' });
    renderPage();
    const publishButtons = await screen.findAllByRole('button', { name: 'Publish' });
    // Only the draft row offers Publish; the published version is history.
    expect(publishButtons).toHaveLength(1);

    fireEvent.click(publishButtons[0]);
    await waitFor(() => expect(api.publishPolicy).toHaveBeenCalledTimes(1));
    fireEvent.click(await screen.findByRole('button', { name: 'Publish' }));
    await waitFor(() => expect(api.publishPolicy).toHaveBeenCalledTimes(2));

    expect(api.publishPolicy.mock.calls[0][0]).toBe(DRAFT_2.id);
    expect(api.publishPolicy.mock.calls[1][1]).toBe(api.publishPolicy.mock.calls[0][1]);
    expect(await screen.findByText(/now the published attendance policy/)).toBeInTheDocument();
  });
});
