/**
 * Feature 77 FR-035 to FR-038 in the portal: everything is picked from a list
 * the server filled, and one content keeps one intent id.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  apiError,
  lastPost,
  renderWithQuery,
  UUID_PATTERN,
} from '../research-supervision/research-supervision.test-utils';
import DataGrantsPage from './DataGrantsPage';
import EthicsApprovalsPage from './EthicsApprovalsPage';

const { get, post, school } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  school: { id: 'school-1' as string | null },
}));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get, post } }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('@/pages/academic/enrolment/useActingSchool', () => ({
  useActingSchool: () => ({
    organizationId: school.id,
    personId: 'me',
    ownGrants: { isLoading: false },
  }),
}));

const row = { id: 'p-1', title: 'Soil study', stage: 'active', supervisor_name: 'A Supervisor' };

beforeEach(() => {
  school.id = 'school-1';
  post.mockReset();
  get.mockReset();
  get.mockImplementation(async (url: string) => {
    const items =
      url.endsWith('/ethics/requests') || url.endsWith('/grants/projects')
        ? [row]
        : url.endsWith('/grant-recipients')
          ? [{ user_id: 'u-2', name: 'B Member' }]
          : [];
    return { data: { items, next_cursor: null } };
  });
});

describe('FR-035 ethics approvals screen', () => {
  it('records for a picked project, and an undone edit keeps the intent id', async () => {
    post.mockRejectedValue(apiError(500, 'SYSTEM.INTERNAL'));
    const user = userEvent.setup();
    renderWithQuery(<EthicsApprovalsPage />);
    await user.click(await screen.findByText('Soil study'));
    await user.type(screen.getByLabelText(/Valid from/), '2027-01-02');
    await user.click(screen.getByLabelText('People'));
    const submit = screen.getByRole('button', { name: 'Record approval' });
    await user.click(submit);
    const first = lastPost(post);
    expect(first.url).toBe('/university/research/p-1/ethics-approvals');
    expect(first.body).toMatchObject({ scope: ['people'], valid_from: '2027-01-02T00:00:00Z' });
    expect(first.headers['Idempotency-Key']).toMatch(UUID_PATTERN);
    await user.click(screen.getByLabelText('Animals'));
    await user.click(submit);
    expect(lastPost(post).body.intent_id).not.toBe(first.body.intent_id);
    await user.click(screen.getByLabelText('Animals'));
    await user.click(submit);
    expect(lastPost(post).body.intent_id).toBe(first.body.intent_id);
  });

  it('asks the server for the school acted in, and nothing without one', async () => {
    school.id = null;
    renderWithQuery(<EthicsApprovalsPage />);
    expect(await screen.findByText('No school to act in')).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });
});

describe('FR-037 data grants screen', () => {
  it('issues to a recipient picked by name', async () => {
    post.mockResolvedValue({ data: {} });
    const user = userEvent.setup();
    renderWithQuery(<DataGrantsPage />);
    await user.click(await screen.findByText('Soil study'));
    await user.click(screen.getByRole('combobox', { name: /Recipient/ }));
    await user.click(await screen.findByRole('option', { name: 'B Member' }));
    await user.click(screen.getByRole('combobox', { name: /Purpose/ }));
    await user.click(screen.getByRole('option', { name: 'Read participant data' }));
    await user.type(screen.getByLabelText(/Ends on/), '2027-06-30');
    await user.click(screen.getByRole('button', { name: 'Issue grant' }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(lastPost(post).body).toMatchObject({
      holder_user_id: 'u-2',
      purpose: 'participant_data',
      valid_to: '2027-06-30T23:59:59Z',
    });
    expect(get).toHaveBeenCalledWith('/university/research/grants/projects', {
      params: { organization_id: 'school-1' },
    });
  });
});
