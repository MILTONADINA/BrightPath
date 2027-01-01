import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent, waitFor, within } from '@testing-library/react';
import { DefenceRecordPanel } from './DefenceRecordPanel';
import { DecisionPanel } from './DecisionPanel';
import { DEFENCE, INTERVAL, PROJECT, backendRefusal, SCHOOL, actList, pick } from './examination-test-support';
import { renderWithQuery } from '../research-supervision/research-supervision.test-utils';

// FR-014 (BP-BLUEPRINT-0602-001): a defence is recorded against the school-local
// interval with attendance and accommodation kept separate, bound to the
// programme vocabulary version; scheduling or absence alone produces no result.

const { post, get } = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post, get } }));

function chooseAttendance(label: RegExp) {
  fireEvent.mouseDown(screen.getByLabelText(/actual attendance/i));
  fireEvent.click(within(screen.getByRole('listbox')).getByText(label));
}

async function fillDefence() {
  await pick(/scheduled defence time/i, /defence time 2026-12-01/i);
  chooseAttendance(/^attended$/i);
  fireEvent.change(screen.getByLabelText(/decision vocabulary version/i), { target: { value: 'v2' } });
}

describe('FR-014 defence record', () => {
  beforeEach(() => {
    post.mockReset();
    get.mockImplementation(async (url, config) => actList(url, config?.params));
  });

  it('requires accommodation or an explicit none before recording', async () => {
    renderWithQuery(<DefenceRecordPanel school={SCHOOL} projectId={PROJECT} online onRecorded={vi.fn()} />);
    await fillDefence();
    expect(screen.getByRole('button', { name: /record defence/i })).toBeDisabled();
    fireEvent.click(screen.getByLabelText(/no accommodation was requested/i));
    expect(screen.getByRole('button', { name: /record defence/i })).toBeEnabled();
  });

  it("records the defence with attendance, 'none' accommodation and the vocabulary version", async () => {
    post.mockResolvedValueOnce({
      data: { id: DEFENCE, project_id: PROJECT, defence_interval_id: INTERVAL, attendance: 'attended', vocabulary_version: 'v2', created_at: '2026-11-12T10:00:00Z' },
    });
    const onRecorded = vi.fn();
    renderWithQuery(<DefenceRecordPanel school={SCHOOL} projectId={PROJECT} online onRecorded={onRecorded} />);
    await fillDefence();
    fireEvent.click(screen.getByLabelText(/no accommodation was requested/i));
    fireEvent.click(screen.getByRole('button', { name: /record defence/i }));

    await waitFor(() => expect(onRecorded).toHaveBeenCalled());
    const [path, body, config] = post.mock.calls[0];
    expect(path).toBe(`/university/research/${PROJECT}/defences`);
    expect(body).toMatchObject({ defence_interval_id: INTERVAL, attendance: 'attended', accommodation: 'none', vocabulary_version: 'v2' });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(screen.getByText(/defence recorded: attended/i)).toBeInTheDocument();
  });

  it('shows an unconfigured vocabulary as a pending not-configured state, not a saved record', async () => {
    post.mockRejectedValueOnce(backendRefusal(409, 'RESEARCH.RULE.NOT_CONFIGURED'));
    renderWithQuery(<DefenceRecordPanel school={SCHOOL} projectId={PROJECT} online onRecorded={vi.fn()} />);
    await fillDefence();
    fireEvent.click(screen.getByLabelText(/no accommodation was requested/i));
    fireEvent.click(screen.getByRole('button', { name: /record defence/i }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/not configured/i));
    expect(screen.queryByText(/defence recorded/i)).not.toBeInTheDocument();
  });

  it('refuses an invalid school-local interval in plain language', async () => {
    post.mockRejectedValueOnce(backendRefusal(400, 'RESEARCH.INTERVAL.INVALID'));
    renderWithQuery(<DefenceRecordPanel school={SCHOOL} projectId={PROJECT} online onRecorded={vi.fn()} />);
    await fillDefence();
    fireEvent.click(screen.getByLabelText(/no accommodation was requested/i));
    fireEvent.click(screen.getByRole('button', { name: /record defence/i }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/school-local interval/i));
  });

  it('keeps the decision pending when the defence was not attended', () => {
    const absent = { id: DEFENCE, project_id: PROJECT, defence_interval_id: INTERVAL, attendance: 'absent' as const, vocabulary_version: 'v2', created_at: '2026-11-12T10:00:00Z' };
    renderWithQuery(<DecisionPanel school={SCHOOL} projectId={PROJECT} online defence={absent} onIssued={vi.fn()} />);
    expect(screen.getByText(/pending: no attended defence/i)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/decision \(from the programme vocabulary\)/i), { target: { value: 'Pass' } });
    fireEvent.change(screen.getByLabelText(/^reason 1/i), { target: { value: 'Met the standard' } });
    expect(screen.getByRole('button', { name: /issue decision/i })).toBeDisabled();
  });
});
