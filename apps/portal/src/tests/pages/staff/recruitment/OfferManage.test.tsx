import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// Spec: features/feature-32-recruitment.md US-32.5 and BP-EMPLOYMENT-OFFER-AC-001:
// accept/withdraw/reject over one terms version leave exactly one outcome; a
// notification failure cannot change the terms and delivery is never claimed.

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));

import OfferManage from '@/pages/staff/recruitment/OfferManage';

const REQUISITION = { id: 'req-1', purpose: 'Mathematics teacher', version_no: 1, revision: 4, status: 'published', essential_criteria: [] };
const ITEM = { id: 'app-1', full_name: 'Amina Otieno', status: 'submitted' };
const OFFER = {
  id: 'off-1', requisition_id: 'req-1', application_id: 'app-1', version_no: 2, supersedes_offer_id: 'off-0',
  compensation_min: '1200.00', compensation_max: '1500.00', currency: 'KES', start_date: '2027-01-04',
  terms_ref: 'terms-7', terms_digest: 'f'.repeat(64), state: 'issued', decided_at: null, issued_at: '2026-11-03T00:00:00Z',
};

const EVIDENCE = { id: 'del-1', channel: 'email', state: 'delivered', receipt_id: 'rcpt-9', recorded_at: '2026-11-04T00:00:00Z' };

function mockReads(offers: unknown[] = [OFFER], evidence: unknown[] = [EVIDENCE]) {
  get.mockImplementation((url: string) => {
    if (url === '/recruitment/requisitions') return Promise.resolve({ data: { data: [REQUISITION], has_more: false, next_after: null } });
    if (url === '/recruitment/requisitions/req-1/applications') return Promise.resolve({ data: { data: [ITEM], has_more: false, next_after: null } });
    if (url === '/recruitment/offers/off-1/acceptance-evidence') return Promise.resolve({ data: { data: evidence, has_more: false, next_after: null } });
    if (url === '/recruitment/offers') return Promise.resolve({ data: { data: offers, has_more: false, next_after: null } });
    return Promise.reject(new Error(`unexpected GET ${url}`));
  });
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ThemeProvider theme={lightTheme}><MemoryRouter><OfferManage /></MemoryRouter></ThemeProvider>
    </QueryClientProvider>,
  );
}

async function pick() {
  await userEvent.click(await screen.findByLabelText('Requisition'));
  fireEvent.click(await screen.findByRole('option', { name: /Mathematics teacher/ }));
  await waitFor(() => expect(screen.getByLabelText('Application')).not.toHaveAttribute('aria-disabled', 'true'));
  await userEvent.click(screen.getByLabelText('Application'));
  fireEvent.click(await screen.findByRole('option', { name: /Amina Otieno/ }));
}

beforeEach(() => {
  get.mockReset();
  post.mockReset();
  mockReads();
});

describe('US-32.5 OfferManage', () => {
  it('US-32.5 shows each offer version with its immutable decimal-string terms and never claims delivery', async () => {
    renderPage();
    await pick();
    const table = await screen.findByRole('table', { name: 'Offer versions' });
    expect(within(table).getByText(/KES 1200.00 – 1500.00/)).toBeInTheDocument();
    expect(within(table).getByText('Not confirmed (pending)')).toBeInTheDocument();
    expect(screen.queryByText(/^delivered$/i)).toBeNull();
  });

  it('US-32.5 issues a new terms version with decimal strings, ISO currency and a stable intent', async () => {
    post.mockResolvedValue({ data: { ...OFFER, id: 'off-2', version_no: 3 } });
    renderPage();
    await pick();
    fireEvent.change(await screen.findByLabelText('Compensation minimum'), { target: { value: '1300.00' } });
    fireEvent.change(screen.getByLabelText('Compensation maximum'), { target: { value: '1600.00' } });
    fireEvent.change(screen.getByLabelText('Currency (ISO 4217)'), { target: { value: 'kes' } });
    fireEvent.change(screen.getByLabelText('Start date'), { target: { value: '2027-02-01' } });
    fireEvent.change(screen.getByLabelText('Approved terms reference'), { target: { value: 'terms-8' } });
    fireEvent.click(screen.getByRole('button', { name: 'Issue offer version' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe('/recruitment/offers');
    expect(body).toMatchObject({
      requisition_id: 'req-1', application_id: 'app-1', compensation_min: '1300.00',
      compensation_max: '1600.00', currency: 'KES', start_date: '2027-02-01', terms_ref: 'terms-8',
    });
    expect(typeof body.compensation_min).toBe('string');
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('US-32.5 records acceptance bound to the exact terms digest with a picked delivery of that offer', async () => {
    post.mockResolvedValue({ data: { ...OFFER, state: 'accepted' } });
    renderPage();
    await pick();
    fireEvent.click(await screen.findByRole('button', { name: 'Record acceptance' }));
    const dialog = await screen.findByRole('dialog');
    const confirm = within(dialog).getByRole('button', { name: 'Confirm' });
    expect(confirm).toBeDisabled();
    expect(within(dialog).queryByRole('textbox')).toBeNull();
    await userEvent.click(await within(dialog).findByLabelText('Acceptance evidence'));
    fireEvent.click(await screen.findByRole('option', { name: /receipt rcpt-9/ }));
    fireEvent.click(confirm);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][0]).toBe('/recruitment/offers/off-1/accept');
    expect(post.mock.calls[0][1]).toMatchObject({ terms_digest: OFFER.terms_digest, acceptance_evidence_ref: 'del-1' });
  });

  it('US-32.5 cannot record acceptance while the offer has no delivered record', async () => {
    mockReads([OFFER], []);
    renderPage();
    await pick();
    fireEvent.click(await screen.findByRole('button', { name: 'Record acceptance' }));
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText(/No delivered record exists/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Confirm' })).toBeDisabled();
    expect(post).not.toHaveBeenCalled();
  });

  it('US-32.5 shows the race loser refusal and keeps the first outcome', async () => {
    post.mockRejectedValue({
      response: { status: 409, data: { error: { code: 'RECRUITMENT.OFFER.STATE_CONFLICT', message: 'Another outcome was recorded first' } }, headers: { 'x-request-id': 'corr-7' } },
    });
    renderPage();
    await pick();
    fireEvent.click(await screen.findByRole('button', { name: 'Withdraw' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Confirm' }));
    expect(await screen.findByText('Code: RECRUITMENT.OFFER.STATE_CONFLICT')).toBeInTheDocument();
    expect(post.mock.calls[0][0]).toBe('/recruitment/offers/off-1/withdraw');
  });

  it('US-32.5 reuses the same intent when a rejection response is lost', async () => {
    post.mockRejectedValueOnce(new Error('Network Error')).mockResolvedValueOnce({ data: { ...OFFER, state: 'rejected' } });
    renderPage();
    await pick();
    fireEvent.click(await screen.findByRole('button', { name: 'Record rejection' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Confirm' })).toBeEnabled());
    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1][1].intent_id).toBe(post.mock.calls[0][1].intent_id);
  });

  it('US-32.5 offers no accept, reject or withdraw action on a settled offer', async () => {
    mockReads([{ ...OFFER, state: 'accepted' }]);
    renderPage();
    await pick();
    await screen.findByRole('table', { name: 'Offer versions' });
    expect(screen.queryByRole('button', { name: 'Record acceptance' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Withdraw' })).toBeNull();
  });
});
