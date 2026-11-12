import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// Spec: features/feature-32-recruitment.md US-32.6 and
// BP-EMPLOYMENT-CONVERSION-AC-001: one employment relationship per accepted
// offer, reconciled across an ambiguous response; no duplicate person, payee or
// role; an abandoned conversion is explicit and recoverable. UX: Stepper.

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));

import ConversionWizard from '@/pages/staff/recruitment/ConversionWizard';

const OFFER = {
  id: 'off-1', requisition_id: 'req-1', application_id: 'app-1', version_no: 1, supersedes_offer_id: null,
  compensation_min: '1200.00', compensation_max: '1500.00', currency: 'KES', start_date: '2027-01-04',
  terms_ref: 'terms-7', terms_digest: 'f'.repeat(64), state: 'accepted', decided_at: '2026-11-04T00:00:00Z', issued_at: '2026-11-03T00:00:00Z',
};
const NO_SIDE_EFFECTS = { roleGrants: 0, sessions: 0, accounts: 0, payees: 0 };

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ThemeProvider theme={lightTheme}><MemoryRouter><ConversionWizard /></MemoryRouter></ThemeProvider>
    </QueryClientProvider>,
  );
}

async function verifyPerson() {
  fireEvent.mouseDown(await screen.findByLabelText('Accepted offer'));
  fireEvent.click(await screen.findByRole('option', { name: /Offer v1/ }));
  fireEvent.click(await screen.findByRole('checkbox'));
}

beforeEach(() => {
  get.mockReset();
  post.mockReset();
  get.mockImplementation((url: string, config?: { params?: Record<string, unknown> }) => {
    if (url === '/recruitment/offers' && config?.params?.state === 'accepted') {
      return Promise.resolve({ data: { data: [OFFER], has_more: false, next_after: null } });
    }
    return Promise.reject(new Error(`unexpected GET ${url}`));
  });
});

describe('US-32.6 ConversionWizard', () => {
  it('US-32.6 lists only accepted offers and requires the person link to be verified first', async () => {
    renderPage();
    expect(screen.getByText('Verify person link')).toBeInTheDocument();
    fireEvent.mouseDown(await screen.findByLabelText('Accepted offer'));
    fireEvent.click(await screen.findByRole('option', { name: /Offer v1/ }));
    expect(screen.queryByRole('button', { name: 'Create employment' })).toBeNull();
    fireEvent.click(screen.getByRole('checkbox'));
    expect(await screen.findByRole('button', { name: 'Create employment' })).toBeEnabled();
  });

  it('US-32.6 creates one employment and confirms no access, payee or role was granted', async () => {
    post.mockResolvedValue({ data: { offer_id: 'off-1', state: 'completed', employment_id: 'emp-1', side_effects: NO_SIDE_EFFECTS } });
    renderPage();
    await verifyPerson();
    fireEvent.click(await screen.findByRole('button', { name: 'Create employment' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe('/recruitment/offers/off-1/conversion');
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(await screen.findByText(/No access, payee or role was granted/)).toBeInTheDocument();
    expect(screen.getByTestId('side-effect-payees')).toHaveTextContent('0');
    expect(screen.getByTestId('side-effect-roleGrants')).toHaveTextContent('0');
  });

  it('US-32.6 retries an ambiguous conversion with the same intent so one employment is reconciled', async () => {
    post
      .mockRejectedValueOnce(new Error('Network Error'))
      .mockResolvedValueOnce({ data: { offer_id: 'off-1', state: 'completed', employment_id: 'emp-1', side_effects: NO_SIDE_EFFECTS } });
    renderPage();
    await verifyPerson();
    fireEvent.click(await screen.findByRole('button', { name: 'Create employment' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Create employment' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Create employment' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1][1].intent_id).toBe(post.mock.calls[0][1].intent_id);
  });

  it('US-32.6 shows an abandoned conversion explicitly and resumes it', async () => {
    post
      .mockResolvedValueOnce({ data: { offer_id: 'off-1', state: 'abandoned', employment_id: null, side_effects: NO_SIDE_EFFECTS } })
      .mockResolvedValueOnce({ data: { offer_id: 'off-1', state: 'completed', employment_id: 'emp-1', side_effects: NO_SIDE_EFFECTS } });
    renderPage();
    await verifyPerson();
    fireEvent.click(await screen.findByRole('button', { name: 'Abandon' }));
    expect(await screen.findByTestId('conversion-abandoned')).toBeInTheDocument();
    expect(post.mock.calls[0][0]).toBe('/recruitment/offers/off-1/conversion/abandon');
    fireEvent.click(screen.getByRole('button', { name: 'Resume conversion' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1][0]).toBe('/recruitment/offers/off-1/conversion');
    expect(await screen.findByText(/One employment relationship exists/)).toBeInTheDocument();
  });

  it('US-32.6 shows the refusal when the approver lost authority and creates nothing', async () => {
    post.mockRejectedValue({
      response: { status: 403, data: { error: { code: 'RECRUITMENT.CONVERSION.APPROVER_NOT_AUTHORIZED', message: 'Approver not authorized' } }, headers: { 'x-request-id': 'corr-3' } },
    });
    renderPage();
    await verifyPerson();
    fireEvent.click(await screen.findByRole('button', { name: 'Create employment' }));
    expect(await screen.findByTestId('recruitment-error-denied')).toBeInTheDocument();
    expect(screen.getByText('corr-3')).toBeInTheDocument();
    expect(screen.queryByText(/One employment relationship exists/)).toBeNull();
  });
});
