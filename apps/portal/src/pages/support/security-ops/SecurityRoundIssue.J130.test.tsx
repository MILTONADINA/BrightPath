/** AC-J130-3 (feature 33): the named approver issues a round from two picked lists. */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { apiError, keyset, ok, renderSecurityOps, UUID_RE } from './security-ops-test-utils';

const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: (...a: unknown[]) => mockGet(...a),
    post: (...a: unknown[]) => mockPost(...a),
  },
}));

import { SecurityRoundIssueForm } from './SecurityRoundIssueForm';

const ROUND = {
  id: '11111111-1111-4111-8111-111111111111',
  checkpoint: 'Main gate',
  round_time: '2026-12-01T18:00:00.000Z',
  school_recorded: true,
};
const OLD = {
  ...ROUND,
  id: '22222222-2222-4222-8222-222222222222',
  checkpoint: 'Old gate',
  school_recorded: false,
};
const OFFICER = { id: '33333333-3333-4333-8333-333333333333', name: 'Guard One' };

beforeEach(() => {
  mockGet.mockReset();
  mockPost.mockReset();
  mockPost.mockResolvedValue(ok({}));
  mockGet.mockImplementation((url: string) =>
    Promise.resolve(url.endsWith('/officers') ? ok({ data: [OFFICER] }) : keyset([ROUND, OLD]))
  );
});

async function fill(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('combobox', { name: /Round/ }));
  await user.click(await screen.findByRole('option', { name: /Main gate/ }));
  await user.click(screen.getByRole('combobox', { name: /Guard/ }));
  await user.click(await screen.findByRole('option', { name: 'Guard One' }));
  fireEvent.change(screen.getByLabelText(/Starts/), { target: { value: '2026-12-02T18:00' } });
  fireEvent.change(screen.getByLabelText(/Ends/), { target: { value: '2026-12-02T20:00' } });
  await user.type(screen.getByRole('textbox', { name: /Assignment reason reference/ }), 'plan-1');
  await user.type(screen.getByRole('textbox', { name: /Assignment evidence reference/ }), 'note-1');
}

describe('J130 issue a round', () => {
  it('sends the picked round and guard with the checkpoint of that round', async () => {
    const user = userEvent.setup();
    renderSecurityOps(<SecurityRoundIssueForm />);
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Assign round' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalled());
    const [url, body, config] = mockPost.mock.calls[0];
    expect(url).toBe('/security-ops/round-appointments');
    expect(body).toMatchObject({
      round_id: ROUND.id,
      officer_id: OFFICER.id,
      required_checkpoints: ['Main gate'],
      reason_reference: 'plan-1',
      evidence_reference: 'note-1',
    });
    expect(body.id).toMatch(UUID_RE);
    expect(config.headers['Idempotency-Key']).toBe(body.id);
  });

  it('shows a round with no school as not recorded and not choosable', async () => {
    const user = userEvent.setup();
    renderSecurityOps(<SecurityRoundIssueForm />);
    await user.click(await screen.findByRole('combobox', { name: /Round/ }));
    const old = await screen.findByRole('option', { name: /Old gate.*no school recorded/ });
    expect(old).toHaveAttribute('aria-disabled', 'true');
  });

  it('keeps one intent for one content, through a lost answer and an undone edit', async () => {
    const user = userEvent.setup();
    mockPost.mockRejectedValue(apiError(408, 'REQUEST.TIMEOUT'));
    renderSecurityOps(<SecurityRoundIssueForm />);
    await fill(user);
    const send = screen.getByRole('button', { name: 'Assign round' });
    await user.click(send);
    expect(await screen.findByText(/It is not known whether this was saved/)).toBeInTheDocument();
    const reason = screen.getByRole('textbox', { name: /Assignment reason reference/ });
    await user.type(reason, '2');
    await waitFor(() => expect(send).toBeEnabled());
    await user.click(send);
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
    await user.type(reason, '{backspace}');
    await waitFor(() => expect(send).toBeEnabled());
    await user.click(send);
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(3));
    const ids = mockPost.mock.calls.map((call) => call[1].id);
    expect(ids[2]).toBe(ids[0]);
    expect(ids[1]).not.toBe(ids[0]);
  });
});
