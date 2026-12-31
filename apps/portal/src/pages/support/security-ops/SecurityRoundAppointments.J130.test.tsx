/**
 * J130 (feature 33 FR-019): the round appointment screen. The officer and the
 * round come from the published pickers, no completion rule is defaulted and a
 * failed or refused read is never shown as empty.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { apiError, ok, renderSecurityOps as renderPage, UUID_RE } from './security-ops-test-utils';

const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

import SecurityRoundAppointments from './SecurityRoundAppointments';

const OPTIONS = '/security-ops/round-appointment-options';
const OFFICER = '11111111-1111-4111-8111-111111111111';
const ROUND = '22222222-2222-4222-8222-222222222222';
const page = (data: unknown[]) =>
  ok({ data, has_more: false, next_cursor: null, pagination: 'LIVE_KEYSET' });
const options = (path: string, config: { params: { kind: string } }) =>
  path !== OPTIONS
    ? Promise.reject(apiError(404, 'NOT_FOUND'))
    : Promise.resolve(
        page(
          config.params.kind === 'officer'
            ? [{ id: OFFICER, label: 'Test Officer' }]
            : [{ id: ROUND, label: 'Gate (from 2027-01-01)' }],
        ),
      );

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

async function choose(label: string, option: RegExp) {
  fireEvent.mouseDown(await screen.findByRole('combobox', { name: label }));
  fireEvent.click(within(await screen.findByRole('listbox')).getByRole('option', { name: option }));
}

const save = () => screen.getByRole('button', { name: 'Appoint officer' });

async function fill() {
  await choose('Round', /Gate/);
  await choose('Officer', /Test Officer/);
  type('Checkpoints (one per line)', 'Gate\nStores\n');
  type('Window starts', '2027-02-01T18:00');
  type('Window ends', '2027-02-01T22:00');
  type('Reason reference', 'ROTA-1');
  type('Evidence reference', 'ROTA-1:signed');
}

async function rules() {
  await choose('Location fix required', /^No$/);
  await choose('Capture must be inside the window', /^Yes$/);
  await choose('Late submission allowed', /^No$/);
}

beforeEach(() => {
  mockGet.mockReset().mockImplementation(options);
  mockPost.mockReset().mockResolvedValue(ok({ id: 'x', replayed: false }));
});

describe('J130 round appointment screen', () => {
  it('J130 appoints a picked officer to a picked round with every rule stated', async () => {
    renderPage(<SecurityRoundAppointments />);
    await fill();
    expect(save()).toBeDisabled();
    await rules();
    fireEvent.click(save());
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    const [path, body] = mockPost.mock.calls[0];
    expect(path).toBe('/security-ops/round-appointments');
    expect(body).toEqual({
      id: expect.stringMatching(UUID_RE),
      round_id: ROUND,
      officer_id: OFFICER,
      window_start: new Date('2027-02-01T18:00').toISOString(),
      window_end: new Date('2027-02-01T22:00').toISOString(),
      required_checkpoints: ['Gate', 'Stores'],
      require_location_fix: false,
      require_capture_in_window: true,
      allow_late: false,
      reason_reference: 'ROTA-1',
      evidence_reference: 'ROTA-1:signed',
    });
    expect(await screen.findByText('Officer appointed.')).toBeInTheDocument();
  });

  it('J130 offers a new round without a typed id and replays one intent on retry', async () => {
    mockPost.mockRejectedValue(apiError(409, 'CONFLICT'));
    renderPage(<SecurityRoundAppointments />);
    await fill();
    await choose('Round', /New round/);
    await rules();
    fireEvent.click(save());
    expect(await screen.findByText(/This was not saved/)).toBeInTheDocument();
    await waitFor(() => expect(save()).toBeEnabled());
    fireEvent.click(save());
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
    const [first, second] = mockPost.mock.calls.map((call) => call[1]);
    expect(first.round_id).toMatch(UUID_RE);
    expect(first.round_id).not.toBe(ROUND);
    expect(second).toEqual(first);
    expect(screen.queryByLabelText(/round id|officer id/i)).not.toBeInTheDocument();
  });

  it('J130 never reuses a new round id after a saved appointment', async () => {
    renderPage(<SecurityRoundAppointments />);
    await fill();
    await choose('Round', /New round/);
    await rules();
    fireEvent.click(save());
    expect(await screen.findByText('Officer appointed.')).toBeInTheDocument();
    type('Reason reference', 'ROTA-2');
    await waitFor(() => expect(save()).toBeEnabled());
    fireEvent.click(save());
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
    const [first, second] = mockPost.mock.calls.map((call) => call[1]);
    expect(second.round_id).toMatch(UUID_RE);
    expect(second.round_id).not.toBe(first.round_id);
  });

  it('J130 says it could not load the pickers, never that there is no officer', async () => {
    mockGet.mockRejectedValue(apiError(400, 'VALIDATION.FIELD_INVALID'));
    renderPage(<SecurityRoundAppointments />);
    expect((await screen.findAllByText('Could not load. Try again.')).length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Appoint officer' })).not.toBeInTheDocument();
  });

  it('J130 says the release does not offer it', async () => {
    mockGet.mockRejectedValue(apiError(403, 'RELEASE.OPERATION.DISABLED'));
    renderPage(<SecurityRoundAppointments />);
    expect(
      await screen.findByText("This is not available in your school's release."),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Appoint officer' })).not.toBeInTheDocument();
  });
});
