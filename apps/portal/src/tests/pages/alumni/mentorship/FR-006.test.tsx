// FR-006 (BP-BLUEPRINT-0717-001): check-ins, complaints and withdrawal keep
// minimum evidence, and a safe reassignment or exit exists for both parties
// without exposing either party's contact details. Staff "Relationship
// detail" screen. Authored, not run this round (owner order 2026-11-10).

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const h = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), online: { value: true } }));
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...a: unknown[]) => h.get(...a), post: (...a: unknown[]) => h.post(...a) },
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => h.online.value }));

import {
  REL_ID,
  httpError,
  networkError,
  relationshipRow,
  renderDetail,
} from './mentorship-fixtures';

const handed = () => ({ relationship: relationshipRow() });

async function recordCheckIn(user: ReturnType<typeof userEvent.setup>, label = 'Going well') {
  await user.click(screen.getByRole('radio', { name: label }));
  await user.click(screen.getByRole('button', { name: 'Record check-in' }));
}

beforeEach(() => {
  h.get.mockReset();
  h.post.mockReset();
  h.online.value = true;
});

describe('MentorshipRelationshipDetail', () => {
  it('FR-006 shows the bounded window handed from the review and never shows identifiers or contact details', () => {
    renderDetail(REL_ID, handed());
    expect(screen.getByText(/Runs from/)).toBeInTheDocument();
    expect(screen.getByTestId('mentorship-relationship-state')).toHaveTextContent('Active');
    const text = document.body.textContent ?? '';
    expect(text).not.toMatch(/aaaaaaaa|bbbbbbbb|mentor@example\.test|\+254700000000/);
    expect(screen.getByText(/Contact details for the mentor and the mentee are never shown/)).toBeInTheDocument();
  });

  it('FR-006 renders the history-not-available note and makes no read request (no GET endpoint exists)', () => {
    renderDetail(REL_ID);
    expect(screen.getByTestId('mentorship-history-unavailable')).toHaveTextContent(
      /not available in this release/,
    );
    expect(screen.getByText('The relationship window is not available in this release.')).toBeInTheDocument();
    expect(h.get).not.toHaveBeenCalled();
  });

  it('FR-006 records a check-in with Idempotency-Key equal to intent_id and lists it', async () => {
    const user = userEvent.setup();
    h.post.mockResolvedValue({
      data: { id: 'c1', status: 'OK', occurred_at: '2026-11-10T09:00:00.000Z', actor_id: 'aaaaaaaa' },
    });
    renderDetail(REL_ID, handed());
    await recordCheckIn(user);
    await waitFor(() => expect(h.post).toHaveBeenCalledTimes(1));
    const [url, body, config] = h.post.mock.calls[0];
    expect(url).toBe(`/mentorship/relationships/${REL_ID}/check-ins`);
    expect(body).toMatchObject({ status: 'OK' });
    expect(typeof body.occurred_at).toBe('string');
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    const log = await screen.findByRole('list', { name: 'Check-ins recorded on this page' });
    expect(within(log).getByText(/going well/)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/aaaaaaaa/);
  });

  it('FR-006 a lost check-in response replays the same intent id', async () => {
    const user = userEvent.setup();
    h.post
      .mockRejectedValueOnce(networkError())
      .mockResolvedValueOnce({ data: { id: 'c1', status: 'OK', occurred_at: '2026-11-10T09:00:00.000Z' } });
    renderDetail(REL_ID, handed());
    await recordCheckIn(user);
    await user.click(await screen.findByRole('button', { name: 'Check status' }));
    await waitFor(() => expect(h.post).toHaveBeenCalledTimes(2));
    expect(h.post.mock.calls[1][1].intent_id).toBe(h.post.mock.calls[0][1].intent_id);
  });

  it('FR-006 a complaint is routed to safeguarding and pauses the relationship', async () => {
    const user = userEvent.setup();
    h.post.mockResolvedValue({ data: { id: 'k1', routed_to: 'SAFEGUARDING', state: 'OPEN' } });
    renderDetail(REL_ID, handed());
    await user.click(screen.getByRole('button', { name: 'Raise a complaint' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('combobox', { name: /What is the concern about/ }));
    await user.click(await screen.findByRole('option', { name: 'Safety' }));
    await user.type(within(dialog).getByLabelText(/Describe what happened/), 'Felt unsafe');
    await user.click(within(dialog).getByRole('button', { name: 'Send to safeguarding' }));
    await waitFor(() => expect(h.post).toHaveBeenCalledTimes(1));
    const [url, body, config] = h.post.mock.calls[0];
    expect(url).toBe(`/mentorship/relationships/${REL_ID}/complaints`);
    expect(body).toMatchObject({ category: 'SAFETY', summary: 'Felt unsafe' });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(await screen.findByText(/sent to the safeguarding team/)).toBeInTheDocument();
    expect(screen.getByTestId('mentorship-relationship-state')).toHaveTextContent(/Paused/);
  });

  it('FR-006 exit with reassignment uses neutral wording and ends the relationship', async () => {
    const user = userEvent.setup();
    h.post.mockResolvedValue({ data: { id: 'x1', mode: 'REASSIGN', reason_code: 'CONFLICT_FOUND' } });
    renderDetail(REL_ID, handed());
    await user.click(screen.getByRole('button', { name: 'End or reassign' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('radio', { name: 'End it and look for another mentor' }));
    await user.click(within(dialog).getByRole('combobox', { name: /Reason/ }));
    await user.click(await screen.findByRole('option', { name: 'A conflict was found' }));
    await user.click(within(dialog).getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(h.post).toHaveBeenCalledTimes(1));
    const [url, body, config] = h.post.mock.calls[0];
    expect(url).toBe(`/mentorship/relationships/${REL_ID}/exit`);
    expect(body).toMatchObject({ mode: 'REASSIGN', reason_code: 'CONFLICT_FOUND' });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(await screen.findByText('This match has ended. We will help find another.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'End or reassign' })).toBeDisabled();
  });

  it('FR-006 a release-disabled answer disables actions and says not available in this release', async () => {
    const user = userEvent.setup();
    h.post.mockRejectedValue(httpError(404, 'RELEASE.OPERATION.DISABLED'));
    renderDetail(REL_ID, handed());
    await recordCheckIn(user);
    expect(await screen.findByTestId('mentorship-release-disabled')).toHaveTextContent(
      'not available in this release',
    );
    expect(screen.getByRole('button', { name: 'Record check-in' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'End or reassign' })).toBeDisabled();
  });

  it('FR-006 offline renders the connected-only message and disables actions', () => {
    h.online.value = false;
    renderDetail(REL_ID, handed());
    expect(screen.getByTestId('mentorship-offline')).toHaveTextContent(/needs a connection/);
    expect(screen.getByRole('button', { name: 'End or reassign' })).toBeDisabled();
  });

  it('FR-006 an inactive relationship (409 MENTORSHIP.RELATIONSHIP_INACTIVE) is explained by code', async () => {
    const user = userEvent.setup();
    h.post.mockRejectedValue(httpError(409, 'MENTORSHIP.RELATIONSHIP_INACTIVE'));
    renderDetail(REL_ID, handed());
    await recordCheckIn(user);
    expect(await screen.findByText(/no longer active/)).toBeInTheDocument();
    expect(screen.getByTestId('mentorship-relationship-state')).toHaveTextContent('Not active');
  });

  it('FR-006 focus returns to the opening control after the exit dialog is cancelled', async () => {
    const user = userEvent.setup();
    renderDetail(REL_ID, handed());
    await user.click(screen.getByRole('button', { name: 'End or reassign' }));
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'End or reassign' })).toHaveFocus());
  });
});
