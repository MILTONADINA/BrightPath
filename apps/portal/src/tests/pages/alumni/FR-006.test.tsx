// FR-006 (BP-BLUEPRINT-0710-FUND-ALLOCATE-001): headroom is conserved by the
// server; a 409 shows both versions, a 422 explains the wrong fund/purpose/
// currency, stale authority is denied, and a correction appends a linked fact
// with a required reason. Codes, never statuses, drive the UI.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { axe, toHaveNoViolations } from 'jest-axe';
import { domainError, networkError, setOnline, ORG_ID } from './alumni-oec-test-helpers';

expect.extend(toHaveNoViolations);

const post = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post: (...args: unknown[]) => post(...args) } }));

import FundAllocationDialog from '@/pages/alumni/FundAllocationDialog';

const settlement = { id: 's-1', contributionFamilyId: 'cf-1', settledMinor: '1000000', currency: 'KES' };
const funds = [{ id: 'f-kes', label: 'Library fund', version: '3', purposeRef: 'purpose-library', purposeLabel: 'Library books', currency: 'KES' }];
const allocation = { id: 'a-1', fundId: 'f-kes', amountMinor: '400000', currency: 'KES' };

async function allocate(amount: string) {
  render(<FundAllocationDialog open onClose={vi.fn()} organizationId={ORG_ID} settlement={settlement} funds={funds} />);
  fireEvent.mouseDown(screen.getByRole('combobox', { name: /restricted fund and purpose/i }));
  fireEvent.click(within(await screen.findByRole('listbox')).getByText(/Library fund/));
  fireEvent.change(screen.getByLabelText(/Amount \(KES\)/), { target: { value: amount } });
  fireEvent.click(screen.getByRole('button', { name: /^allocate$/i }));
}

describe('FR-006 headroom conservation and corrections', () => {
  beforeEach(() => {
    post.mockReset();
    setOnline(true);
  });

  it('409 headroom exceeded shows your version and the server version; nothing saved', async () => {
    post.mockRejectedValue(domainError(409, 'FINANCE.FUND.HEADROOM_EXCEEDED'));
    await allocate('9000.00');
    expect(await screen.findByText('Changed by someone else')).toBeInTheDocument();
    expect(screen.getByText(/Another allocation or refund changed the headroom/i)).toBeInTheDocument();
    expect(screen.getByText('Your version')).toBeInTheDocument();
    expect(screen.getByText(/9000\.00 KES to Library fund \(fund version 3\)/)).toBeInTheDocument();
    expect(screen.getByText('Server version')).toBeInTheDocument();
    expect(screen.queryByText('Allocation recorded')).not.toBeInTheDocument();
  });

  it.each([
    ['FINANCE.FUND.MISMATCH', /does not match this settlement/i],
    ['FINANCE.SETTLEMENT.NOT_AUTHENTIC', /not an authentic settled payment/i],
  ])('422 %s explains the refusal', async (code, text) => {
    post.mockRejectedValue(domainError(422, code));
    await allocate('100.00');
    expect(await screen.findByText(text)).toBeInTheDocument();
  });

  it('stale fund version is a conflict, not a generic error', async () => {
    post.mockRejectedValue(domainError(409, 'ALUMNI.VERSION.STALE'));
    await allocate('100.00');
    expect(await screen.findByText(/fund changed after you opened it/i)).toBeInTheDocument();
  });

  it('a refusal after a conflict is a new decision with a new intent', async () => {
    post.mockRejectedValueOnce(domainError(409, 'FINANCE.FUND.HEADROOM_EXCEEDED'));
    await allocate('9000.00');
    await screen.findByText('Changed by someone else');
    post.mockResolvedValueOnce({ data: { id: 'a-2', fund_id: 'f-kes', corrects_id: null, currency: 'KES', amount_minor: '100000', created_at: '2026-11-12T00:00:00Z' } });
    fireEvent.change(screen.getByLabelText(/Amount \(KES\)/), { target: { value: '1000.00' } });
    fireEvent.click(screen.getByRole('button', { name: /^allocate$/i }));
    await screen.findByText('Allocation recorded');
    expect(post.mock.calls[1][1].intent_id).not.toBe(post.mock.calls[0][1].intent_id);
  });

  it('correction requires a reason and sends a signed exact delta', async () => {
    post.mockResolvedValue({ data: { id: 'c-1', fund_id: 'f-kes', corrects_id: 'a-1', currency: 'KES', amount_minor: '-50000', created_at: '2026-11-12T00:00:00Z' } });
    render(<FundAllocationDialog open onClose={vi.fn()} organizationId={ORG_ID} correctAllocation={allocation} />);
    fireEvent.change(screen.getByLabelText(/Change \(KES\)/), { target: { value: '-500.00' } });
    fireEvent.click(screen.getByRole('button', { name: /append correction/i }));
    expect(screen.getByText(/A reason is required/i)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/Reason for correction/i), { target: { value: 'Donor asked to split the gift' } });
    fireEvent.click(screen.getByRole('button', { name: /append correction/i }));
    await screen.findByText('Correction appended');
    const [path, body, config] = post.mock.calls[0];
    expect(path).toBe('/finance/fund-allocations/a-1/corrections');
    expect(body).toMatchObject({ organization_id: ORG_ID, delta_minor: '-50000', reason: 'Donor asked to split the gift' });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(screen.getByText(/original allocation and its restricted purpose remain/i)).toBeInTheDocument();
  });

  it('indeterminate correction locks the form and only reconciles the same intent', async () => {
    post.mockRejectedValueOnce(networkError());
    render(<FundAllocationDialog open onClose={vi.fn()} organizationId={ORG_ID} correctAllocation={allocation} />);
    fireEvent.change(screen.getByLabelText(/Change \(KES\)/), { target: { value: '10.00' } });
    fireEvent.change(screen.getByLabelText(/Reason for correction/i), { target: { value: 'Typo' } });
    fireEvent.click(screen.getByRole('button', { name: /append correction/i }));
    await screen.findByText('Outcome unknown');
    expect(screen.getByRole('button', { name: /append correction/i })).toBeDisabled();
    post.mockResolvedValueOnce({ data: { id: 'c-1', fund_id: 'f-kes', corrects_id: 'a-1', currency: 'KES', amount_minor: '1000', created_at: '2026-11-12T00:00:00Z' } });
    fireEvent.click(screen.getByRole('button', { name: /check status/i }));
    await screen.findByText('Correction appended');
    expect(post.mock.calls[1][1]).toEqual(post.mock.calls[0][1]);
  });

  it('has no axe violations in the conflict state', async () => {
    post.mockRejectedValue(domainError(409, 'FINANCE.FUND.HEADROOM_EXCEEDED'));
    await allocate('9000.00');
    await screen.findByText('Changed by someone else');
    expect(await axe(document.body)).toHaveNoViolations();
  });
});
