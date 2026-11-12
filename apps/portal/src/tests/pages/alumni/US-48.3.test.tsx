// US-48.3 (AC BP-BLUEPRINT-0710-FUND-ALLOCATE-AC-001, -FRESH023-AC-001): a
// finance approver allocates settled money to a restricted fund within exact
// headroom, then corrects it. Journey-level states: denied (absent), offline
// (connected-only), error distinct from empty, focus on the outcome.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import { axe, toHaveNoViolations } from 'jest-axe';
import { domainError, setOnline, ORG_ID } from './alumni-oec-test-helpers';

expect.extend(toHaveNoViolations);

const post = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post: (...args: unknown[]) => post(...args) } }));

import FundAllocationDialog from '@/pages/alumni/FundAllocationDialog';

const settlement = { id: 's-1', contributionFamilyId: 'cf-1', settledMinor: '1000000', currency: 'KES' };
const funds = [{ id: 'f-kes', label: 'Library fund', version: '3', purposeRef: 'purpose-library', purposeLabel: 'Library books', currency: 'KES' }];

async function fillAndSubmit(amount = '4000.00') {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: /restricted fund and purpose/i }));
  fireEvent.click(within(await screen.findByRole('listbox')).getByText(/Library fund/));
  fireEvent.change(screen.getByLabelText(/Amount \(KES\)/), { target: { value: amount } });
  fireEvent.click(screen.getByRole('button', { name: /^allocate$/i }));
}

describe('US-48.3 allocate settled money within exact headroom', () => {
  beforeEach(() => {
    post.mockReset();
    setOnline(true);
  });
  afterEach(() => setOnline(true));

  it('allocates, then appends a linked correction from the same dialog', async () => {
    const onAllocated = vi.fn();
    post.mockResolvedValueOnce({ data: { id: 'a-1', fund_id: 'f-kes', corrects_id: null, currency: 'KES', amount_minor: '400000', created_at: '2026-11-12T00:00:00Z' } });
    render(<FundAllocationDialog open onClose={vi.fn()} organizationId={ORG_ID} settlement={settlement} funds={funds} onAllocated={onAllocated} />);
    await fillAndSubmit();
    expect(await screen.findByText(/4000\.00 KES allocated to Library fund/)).toBeInTheDocument();
    expect(onAllocated).toHaveBeenCalledWith(expect.objectContaining({ id: 'a-1', amount_minor: '400000' }));
    fireEvent.click(screen.getByRole('button', { name: /correct this allocation/i }));
    expect(screen.getByRole('heading', { name: /correct fund allocation/i })).toBeInTheDocument();
    expect(screen.getByText('4000.00 KES')).toBeInTheDocument();
  });

  it('denied means absent: RELEASE.OPERATION.DISABLED removes the allocate action', async () => {
    post.mockRejectedValue(domainError(404, 'RELEASE.OPERATION.DISABLED'));
    render(<FundAllocationDialog open onClose={vi.fn()} organizationId={ORG_ID} settlement={settlement} funds={funds} />);
    await fillAndSubmit();
    await screen.findByText('Not available');
    expect(screen.queryByRole('button', { name: /^allocate$/i })).not.toBeInTheDocument();
  });

  it('missing capability also removes the action', async () => {
    post.mockRejectedValue(domainError(403, 'ALUMNI.CAPABILITY.MISSING'));
    render(<FundAllocationDialog open onClose={vi.fn()} organizationId={ORG_ID} settlement={settlement} funds={funds} />);
    await fillAndSubmit();
    await screen.findByText('Not available to you');
    expect(screen.queryByRole('button', { name: /^allocate$/i })).not.toBeInTheDocument();
  });

  it('offline: connected-only, nothing sent and nothing stored locally', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    setOnline(false);
    render(<FundAllocationDialog open onClose={vi.fn()} organizationId={ORG_ID} settlement={settlement} funds={funds} />);
    await fillAndSubmit();
    expect(await screen.findByText('You are offline')).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
    setItem.mockRestore();
  });

  it('a server error is distinct from the empty state', async () => {
    post.mockRejectedValue(domainError(400, null));
    render(<FundAllocationDialog open onClose={vi.fn()} organizationId={ORG_ID} settlement={settlement} funds={funds} />);
    await fillAndSubmit();
    expect(await screen.findByText('Check the details')).toBeInTheDocument();
    expect(screen.queryByText(/No settled contribution is selected/i)).not.toBeInTheDocument();
  });

  it('empty funds state is truthful', () => {
    render(<FundAllocationDialog open onClose={vi.fn()} organizationId={ORG_ID} settlement={settlement} funds={[]} />);
    expect(screen.getByText(/No approved restricted fund is available/i)).toBeInTheDocument();
  });

  it('focus moves to the outcome', async () => {
    post.mockRejectedValue(domainError(409, 'FINANCE.FUND.HEADROOM_EXCEEDED'));
    render(<FundAllocationDialog open onClose={vi.fn()} organizationId={ORG_ID} settlement={settlement} funds={funds} />);
    await fillAndSubmit();
    await screen.findByText('Changed by someone else');
    await waitFor(() => expect(document.activeElement?.textContent).toMatch(/Changed by someone else/));
  });

  it('has no axe violations', async () => {
    render(<FundAllocationDialog open onClose={vi.fn()} organizationId={ORG_ID} settlement={settlement} funds={funds} />);
    expect(await axe(document.body)).toHaveNoViolations();
  });
});
