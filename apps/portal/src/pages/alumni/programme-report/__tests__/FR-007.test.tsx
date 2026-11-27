// FR-007 (BP-BLUEPRINT-0718-001): mentorship programme measures exist only
// under a separately approved event inventory with purpose, denominator,
// nonresponse semantics, retention and kill switch. Portal programme report.
// Authored, not run this round (owner order 2026-11-10).

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const h = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), online: { value: true } }));
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...a: unknown[]) => h.get(...a), post: (...a: unknown[]) => h.post(...a) },
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => h.online.value }));

import ProgrammeReport from '../ProgrammeReport';
import { toProgrammeMeasure, toProgrammeReport } from '@/lib/api/alumni-programme-report';

const INV = '11111111-1111-4111-8111-111111111111';

function httpError(status: number, code: string) {
  return { isAxiosError: true, response: { status, data: { error: { code, message: 'x' } } } };
}

function notCollected(inventoryId: string | null = null) {
  return {
    data: {
      inventoryId,
      generatedAt: '2026-11-12T08:00:00.000Z',
      measures: ['CONNECTION', 'MEETING', 'FEEDBACK', 'OUTCOME'].map((kind) => ({ kind, status: 'NOT_COLLECTED' })),
    },
  };
}

beforeEach(() => {
  h.get.mockReset();
  h.post.mockReset();
  h.online.value = true;
});

describe('FR-007 programme report', () => {
  it('states "Not collected" per measure and renders no figure when no inventory covers it', async () => {
    h.get.mockResolvedValue(notCollected());
    render(<ProgrammeReport />);
    for (const kind of ['CONNECTION', 'MEETING', 'FEEDBACK', 'OUTCOME']) {
      const card = await screen.findByTestId(`measure-${kind}`);
      expect(within(card).getByText('Not collected')).toBeInTheDocument();
      expect(within(card).queryByText(/\d/)).toBeNull();
      expect(within(card).queryByText(/%/)).toBeNull();
    }
    expect(screen.getByTestId('inventory-none')).toBeInTheDocument();
    expect(h.get).toHaveBeenCalledWith('/mentorship/programme-report');
  });

  it('shows exact denominator, nonresponse and completeness for a collected measure', async () => {
    h.get.mockResolvedValue({
      data: {
        inventoryId: INV,
        generatedAt: '2026-11-12T08:00:00.000Z',
        measures: [
          { kind: 'CONNECTION', status: 'COLLECTED', observed: 6, denominator: 8, missing: 2, completeness: 0.75 },
          { kind: 'MEETING', status: 'SUPPRESSED' },
          { kind: 'FEEDBACK', status: 'NOT_COLLECTED' },
          { kind: 'OUTCOME', status: 'NOT_COLLECTED' },
        ],
      },
    });
    render(<ProgrammeReport />);
    const card = await screen.findByTestId('measure-CONNECTION');
    expect(within(card).getByTestId('measure-denominator')).toHaveTextContent('8 recorded events');
    expect(within(card).getByTestId('measure-missing')).toHaveTextContent('2 events not observed');
    expect(within(card).getByTestId('measure-completeness')).toHaveTextContent('6 of 8 (75.0%)');
    expect(within(screen.getByTestId('measure-MEETING')).queryByText(/\d/)).toBeNull();
    expect(within(screen.getByTestId('measure-FEEDBACK')).getByText('Not collected')).toBeInTheDocument();
  });

  it('never turns an incomplete or malformed COLLECTED row into a figure', () => {
    expect(toProgrammeMeasure({ kind: 'MEETING', status: 'COLLECTED', observed: 3 })).toEqual({
      kind: 'MEETING',
      status: 'NOT_COLLECTED',
    });
    expect(
      toProgrammeMeasure({ kind: 'MEETING', status: 'COLLECTED', observed: 0, denominator: 0, missing: 0, completeness: 0 }),
    ).toEqual({ kind: 'MEETING', status: 'NOT_COLLECTED' });
    expect(toProgrammeReport({ measures: [] }).measures.every((m) => m.status === 'NOT_COLLECTED')).toBe(true);
  });

  it('approves an inventory with every required term and the same Idempotency-Key and intent_id', async () => {
    const user = userEvent.setup();
    h.get.mockResolvedValue(notCollected());
    h.post.mockResolvedValue({
      data: {
        id: INV,
        purpose: 'Programme quality review',
        measure_kinds: ['MEETING'],
        denominator_rule: 'Scheduled meetings',
        nonresponse_rule: 'Unreported meetings stay missing',
        retention_rule: 'Two years then deleted',
        approved_at: '2026-11-12T08:00:00.000Z',
        effective_from: '2026-11-12T00:00:00.000Z',
        effective_to: null,
        kill_switch: false,
      },
    });
    render(<ProgrammeReport />);
    await user.click(await screen.findByRole('button', { name: 'Approve an inventory' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Approve inventory' }));
    expect(h.post).not.toHaveBeenCalled();
    await user.type(within(dialog).getByLabelText(/Purpose/), 'Programme quality review');
    await user.type(within(dialog).getByLabelText(/^Denominator/), 'Scheduled meetings');
    await user.type(within(dialog).getByLabelText(/Nonresponse semantics/), 'Unreported meetings stay missing');
    await user.type(within(dialog).getByLabelText(/Retention/), 'Two years then deleted');
    await user.click(within(dialog).getByLabelText('Meeting frequency'));
    await user.type(within(dialog).getByLabelText(/Effective from/), '2026-11-12');
    await user.click(within(dialog).getByRole('button', { name: 'Approve inventory' }));
    await waitFor(() => expect(h.post).toHaveBeenCalledTimes(1));
    const [url, body, config] = h.post.mock.calls[0];
    expect(url).toBe('/mentorship/event-inventories');
    expect(body).toMatchObject({ measure_kinds: ['MEETING'], purpose: 'Programme quality review' });
    expect(body).not.toHaveProperty('effective_to');
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('kill switch: confirm dialog, same key and intent, focus returns, report reloads', async () => {
    const user = userEvent.setup();
    h.get.mockResolvedValueOnce(notCollected(INV)).mockResolvedValue(notCollected());
    h.post.mockResolvedValue({ data: { id: INV, kill_switch: true } });
    render(<ProgrammeReport />);
    const trigger = await screen.findByRole('button', { name: /Stop collection \(kill switch\)/ });
    await user.click(trigger);
    const dialog = await screen.findByRole('dialog');
    expect(h.post).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'Stop collection' }));
    await waitFor(() => expect(h.post).toHaveBeenCalledTimes(1));
    const [url, body, config] = h.post.mock.calls[0];
    expect(url).toBe(`/mentorship/event-inventories/${INV}/kill`);
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(await screen.findByText(/Kill switch applied/)).toBeInTheDocument();
    await waitFor(() => expect(h.get).toHaveBeenCalledTimes(2));
    // Focus returns to the trigger if it still exists, else to the page heading.
    const heading = screen.getByRole('heading', { level: 1 });
    await waitFor(() =>
      expect([heading, trigger].includes(document.activeElement as HTMLElement) && (document.activeElement as HTMLElement).isConnected).toBe(true),
    );
  });

  it('a capability denial on the kill switch disables inventory actions', async () => {
    const user = userEvent.setup();
    h.get.mockResolvedValue(notCollected(INV));
    h.post.mockRejectedValue(httpError(403, 'ALUMNI.CAPABILITY.NOT_GRANTED'));
    render(<ProgrammeReport />);
    await user.click(await screen.findByRole('button', { name: /Stop collection \(kill switch\)/ }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Stop collection' }));
    expect(await screen.findByTestId('inventory-actions-denied')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByRole('button', { name: /Stop collection \(kill switch\)/ })).toBeDisabled();
  });
});
