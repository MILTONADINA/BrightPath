/**
 * Feature 18 FR-007 (BP-GLOBAL-AC-008) for the correction approvals screen
 * (FR-019, US-18.2): a distinct approver lists pending corrections, opens one
 * and approves or refuses it. Every state is accessible, keyboard operable,
 * shows money with its currency, and nothing is sent or queued offline.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toHaveNoViolations } from 'jest-axe';
import { runAxe } from '@/tests/setup/axe-helper';
import * as client from '@/lib/api/financial/finance-adjustments/client';
import CorrectionApprovalsPage from '@/pages/finance/adjustments/CorrectionApprovalsPage';
import CorrectionsPage from '@/pages/finance/adjustments/CorrectionsPage';
import type { CorrectionDetail, CorrectionListPage } from '@/lib/api/financial/finance-adjustments/types';
import { IDS, correction, failure, money } from './fr-007-fixtures';

expect.extend(toHaveNoViolations);

import { WithQueries, listedSources } from '@/tests/support/correction-source';

vi.mock('@/lib/api/financial/finance-adjustments/client', () => ({
  recordManualSettlement: vi.fn(),
  getSettlement: vi.fn(),
  prepareCorrection: vi.fn(),
  decideCorrection: vi.fn(),
  listCorrections: vi.fn(),
  getCorrection: vi.fn(),
  getLedgerReport: vi.fn(),
  generateExport: vi.fn(),
  getExportSnapshot: vi.fn(),
  revokeExport: vi.fn(),
}));

const api = vi.mocked(client);
const never = <T,>() => new Promise<T>(() => undefined);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function setOnline(online: boolean) {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => online });
  act(() => {
    window.dispatchEvent(new Event(online ? 'online' : 'offline'));
  });
}

function pageOf(overrides: Partial<CorrectionListPage> = {}): CorrectionListPage {
  return {
    items: [
      {
        id: IDS.correction,
        source_id: IDS.settlement,
        kind: 'refund',
        money: money('KES', '20000', 2),
        state: 'pending_approval',
        prepared_by: '88888888-8888-4888-8888-888888888888',
        caller_is_preparer: false,
        created_at: '2026-11-11T08:00:00.000Z',
      },
    ],
    next_cursor: null,
    completeness: 'COMPLETE',
    ...overrides,
  };
}

function detailOf(overrides: Partial<CorrectionDetail> = {}): CorrectionDetail {
  return {
    ...correction('pending_approval'),
    reason: 'Paid twice at the desk',
    evidence_ref: 'CASHBOOK-12',
    destination_ref: 'BANK-REF-9',
    created_at: '2026-11-11T08:00:00.000Z',
    decided_at: null,
    decision_note: null,
    source_remaining: money('KES', '150000', 2),
    source_version: 0,
    caller_is_preparer: false,
    ...overrides,
  };
}

async function openFirst(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: 'Open refund correction of KES 200.00' }));
  await screen.findByRole('heading', { name: 'Refund correction of KES 200.00' });
}

beforeEach(() => {
  vi.clearAllMocks();
  setOnline(true);
});

afterEach(() => setOnline(true));

describe('FR-007 correction approvals screen', () => {
  it('loading state is announced and accessible', async () => {
    api.listCorrections.mockReturnValue(never());
    const { container } = render(<CorrectionApprovalsPage />);
    expect(screen.getByText('Loading corrections waiting for approval.')).toBeInTheDocument();
    expect(await runAxe(container)).toHaveNoViolations();
  });

  it('asks the server only for pending corrections, bounded to one page', async () => {
    api.listCorrections.mockResolvedValue({ ok: true, value: pageOf() });
    render(<CorrectionApprovalsPage />);
    await screen.findByText('KES 200.00');
    expect(api.listCorrections).toHaveBeenCalledWith({ status: 'pending_approval', after: undefined, limit: 25 });
  });

  it('empty state', async () => {
    api.listCorrections.mockResolvedValue({ ok: true, value: pageOf({ items: [] }) });
    const { container } = render(<CorrectionApprovalsPage />);
    expect(await screen.findByText('No corrections are waiting for approval in your school.')).toBeInTheDocument();
    expect(await runAxe(container)).toHaveNoViolations();
  });

  it('denied state shows plain words and the request id', async () => {
    api.listCorrections.mockResolvedValue({ ok: false, failure: failure('denied', 'FINANCE.CAPABILITY.DENIED') });
    render(<CorrectionApprovalsPage />);
    expect(await screen.findByText('Not available to you')).toBeInTheDocument();
    expect(screen.getByText('Request ID: req-fr007-1')).toBeInTheDocument();
  });

  it('error state shows the request id and a way to try again', async () => {
    api.listCorrections.mockResolvedValue({ ok: false, failure: failure('error', 'INTERNAL') });
    render(<CorrectionApprovalsPage />);
    expect(await screen.findByText('Request ID: req-fr007-1')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Load the list again' })).toBeEnabled();
  });

  it('offline: nothing is sent and the banner says nothing is queued', async () => {
    setOnline(false);
    render(<CorrectionApprovalsPage />);
    expect(screen.getAllByText('You are offline').length).toBeGreaterThan(0);
    expect(screen.getByText(/Nothing on this page is saved or queued/)).toBeInTheDocument();
    expect(api.listCorrections).not.toHaveBeenCalled();
  });

  it('a distinct approver opens, reviews and approves from the keyboard with a fresh intent', async () => {
    const user = userEvent.setup();
    api.listCorrections.mockResolvedValue({ ok: true, value: pageOf() });
    api.getCorrection
      .mockResolvedValueOnce({ ok: true, value: detailOf() })
      .mockResolvedValueOnce({
        ok: true,
        value: detailOf({ ...correction('approved'), decided_at: '2026-11-11T09:00:00.000Z' }),
      });
    api.decideCorrection.mockResolvedValue({ ok: true, value: correction('approved') });
    const { container } = render(<CorrectionApprovalsPage />);

    const openButton = await screen.findByRole('button', { name: 'Open refund correction of KES 200.00' });
    openButton.focus();
    await user.keyboard('{Enter}');
    const heading = await screen.findByRole('heading', { name: 'Refund correction of KES 200.00' });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(screen.getByText('Paid twice at the desk')).toBeInTheDocument();
    expect(screen.getByText('KES 1500.00')).toBeInTheDocument();
    expect(await runAxe(container)).toHaveNoViolations();

    await user.click(screen.getByLabelText('Approve'));
    await user.click(screen.getByRole('button', { name: 'Submit decision' }));
    expect(api.decideCorrection).toHaveBeenCalledWith(IDS.correction, { decision: 'approved' }, expect.stringMatching(UUID));
    expect(await screen.findByText('The correction was approved.')).toBeInTheDocument();
    expect(await screen.findByText('Status: Approved')).toBeInTheDocument();
    expect(screen.getByText('refund_payable: KES 200.00')).toBeInTheDocument();
  });

  it('a lost response is retried with the same intent; a different decision gets a new one', async () => {
    const user = userEvent.setup();
    api.listCorrections.mockResolvedValue({ ok: true, value: pageOf() });
    api.getCorrection.mockResolvedValue({ ok: true, value: detailOf() });
    api.decideCorrection.mockResolvedValue({ ok: false, failure: failure('indeterminate', 'CLIENT.NO_RESPONSE', null) });
    render(<CorrectionApprovalsPage />);
    await openFirst(user);

    await user.click(screen.getByLabelText('Approve'));
    await user.click(screen.getByRole('button', { name: 'Submit decision' }));
    expect(await screen.findByText('Result unknown')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Send the same decision again' }));
    const [first, second] = api.decideCorrection.mock.calls.map((c) => c[2]);
    expect(second).toBe(first);

    await user.click(screen.getByLabelText('Refuse'));
    await user.click(screen.getByRole('button', { name: 'Send the same decision again' }));
    expect(api.decideCorrection.mock.calls[2][2]).not.toBe(first);
  });

  it('the preparer opening their own correction gets no decision form', async () => {
    const user = userEvent.setup();
    api.listCorrections.mockResolvedValue({
      ok: true,
      value: pageOf({ items: [{ ...pageOf().items[0], caller_is_preparer: true }] }),
    });
    api.getCorrection.mockResolvedValue({ ok: true, value: detailOf({ caller_is_preparer: true }) });
    render(<CorrectionApprovalsPage />);
    expect(await screen.findByText('You (a different person must approve)')).toBeInTheDocument();
    await openFirst(user);
    expect(screen.getByText('A different person must approve')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Submit decision' })).not.toBeInTheDocument();
  });

  it('headroom: approve is turned off with the reason in text; refusing stays possible', async () => {
    const user = userEvent.setup();
    api.listCorrections.mockResolvedValue({ ok: true, value: pageOf() });
    api.getCorrection.mockResolvedValue({ ok: true, value: detailOf({ source_remaining: money('KES', '5000', 2) }) });
    render(<CorrectionApprovalsPage />);
    await openFirst(user);
    expect(screen.getByText('Not enough remaining value')).toBeInTheDocument();
    expect(screen.getByLabelText('Approve')).toBeDisabled();
    expect(screen.getByLabelText('Refuse')).toBeEnabled();
    expect(screen.getByText(/^Only KES 50\.00 can still be corrected on this payment\.$/)).toBeInTheDocument();
    expect(screen.getByText(/^Approve is not possible: only KES 50\.00/)).toBeInTheDocument();
  });

  it('headroom refused by the server shows the refusal and request id', async () => {
    const user = userEvent.setup();
    api.listCorrections.mockResolvedValue({ ok: true, value: pageOf() });
    api.getCorrection.mockResolvedValue({ ok: true, value: detailOf() });
    api.decideCorrection.mockResolvedValue({ ok: false, failure: failure('conflict', 'FINANCE.HEADROOM.EXCEEDED') });
    render(<CorrectionApprovalsPage />);
    await openFirst(user);
    await user.click(screen.getByLabelText('Approve'));
    await user.click(screen.getByRole('button', { name: 'Submit decision' }));
    expect(await screen.findByText('Status: Refused: not enough remaining value')).toBeInTheDocument();
    expect(screen.getByText('Request ID: req-fr007-1')).toBeInTheDocument();
  });

  it('conflict (stale base) offers to load the correction again', async () => {
    const user = userEvent.setup();
    api.listCorrections.mockResolvedValue({ ok: true, value: pageOf() });
    api.getCorrection.mockResolvedValue({ ok: true, value: detailOf() });
    api.decideCorrection.mockResolvedValue({ ok: false, failure: failure('conflict', 'FINANCE.BASE.STALE') });
    render(<CorrectionApprovalsPage />);
    await openFirst(user);
    await user.click(screen.getByLabelText('Refuse'));
    await user.click(screen.getByRole('button', { name: 'Submit decision' }));
    expect(await screen.findByText('Status: Conflict')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Load this correction again' }));
    await waitFor(() => expect(api.getCorrection).toHaveBeenCalledTimes(2));
  });

  it('a stale base is shown before deciding and approve is turned off', async () => {
    const user = userEvent.setup();
    api.listCorrections.mockResolvedValue({ ok: true, value: pageOf() });
    api.getCorrection.mockResolvedValue({ ok: true, value: detailOf({ source_version: 1 }) });
    render(<CorrectionApprovalsPage />);
    await openFirst(user);
    expect(screen.getByText('The source has changed')).toBeInTheDocument();
    expect(screen.getByLabelText('Approve')).toBeDisabled();
  });

  it('an out-of-scope id reads as not found with the request id', async () => {
    const user = userEvent.setup();
    api.listCorrections.mockResolvedValue({ ok: true, value: pageOf() });
    api.getCorrection.mockResolvedValue({ ok: false, failure: failure('not_found', 'FINANCE.RESOURCE.NOT_FOUND') });
    render(<CorrectionApprovalsPage />);
    await user.click(await screen.findByRole('button', { name: 'Open refund correction of KES 200.00' }));
    expect(await screen.findByText('Not found')).toBeInTheDocument();
    expect(screen.getByText('Request ID: req-fr007-1')).toBeInTheDocument();
  });

  it('next page follows the keyset cursor', async () => {
    const user = userEvent.setup();
    api.listCorrections
      .mockResolvedValueOnce({ ok: true, value: pageOf({ next_cursor: IDS.correction }) })
      .mockResolvedValueOnce({ ok: true, value: pageOf({ items: [] }) });
    render(<CorrectionApprovalsPage />);
    await user.click(await screen.findByRole('button', { name: 'Next page' }));
    await waitFor(() =>
      expect(api.listCorrections).toHaveBeenLastCalledWith({ status: 'pending_approval', after: IDS.correction, limit: 25 }),
    );
    expect(await screen.findByRole('button', { name: 'First page' })).toBeInTheDocument();
  });
});

describe('FR-007 corrections screen links to approvals', () => {
  it('no longer says opening a correction is unavailable and links to the approvals list', () => {
    api.getLedgerReport.mockResolvedValue({ ok: true, value: listedSources() });
    render(<WithQueries><CorrectionsPage /></WithQueries>);
    expect(screen.queryByText(/not available yet/i)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Corrections waiting for approval' })).toHaveAttribute(
      'href',
      '/finance/adjustments/corrections/approvals',
    );
  });
});
