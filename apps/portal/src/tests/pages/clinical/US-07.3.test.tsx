/**
 * US-07.3 Record a medication order (BP-HEALTH-MEDICATION-ORDER-AC-001).
 * The order screen takes no input from a visit, message or administration,
 * has no dosage field, requires the exact learner and reviewed safety input,
 * and refusals are typed by code.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
const net = vi.hoisted(() => ({ online: true }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => net.online }));
vi.mock('@/lib/clinical/clinical-release-gate', () => ({
  isClinicalOperationAdmitted: () => true,
  isClinicalSurfaceAdmitted: () => true,
  CLINICAL_RELEASE_OPERATIONS: [],
}));

import MedicationOrderPage from '@/pages/clinical/medication/MedicationOrderPage';
import { toOrderInput } from '@/pages/clinical/medication/MedicationOrderPage.helpers';

const LEARNER_ID = '22222222-2222-4222-8222-222222222222';
const ORDER_ID = '33333333-3333-4333-8333-333333333333';

const apiError = (status: number, code: string) => ({
  response: { status, data: { success: false, data: null, error: { code, message: 'x' } } },
});

function renderPage(path = '/nurse/clinical/medication-orders/new') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <MedicationOrderPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function fillValidOrder() {
  await userEvent.type(screen.getByLabelText(/learner record id/i), LEARNER_ID);
  await userEvent.type(screen.getByLabelText(/medication catalogue reference/i), 'MED-0042');
  await userEvent.type(screen.getByLabelText(/dosing statement reference/i), 'DOSE-STMT-7');
  await userEvent.type(screen.getByLabelText(/reviewed safety input reference/i), 'SR-19');
}

beforeEach(() => {
  api.get.mockReset();
  api.post.mockReset();
  net.online = true;
});

describe('US-07.3 medication order', () => {
  it('has no dosage, quantity or frequency field: software never supplies a dose', () => {
    renderPage();
    for (const name of [/^dose$/i, /dosage/i, /quantity/i, /frequency/i, /\bmg\b/i, /amount/i]) {
      expect(screen.queryByRole('textbox', { name })).toBeNull();
      expect(screen.queryByRole('spinbutton', { name })).toBeNull();
    }
    expect(screen.getByText(/never suggests or fills in a dose/i)).toBeInTheDocument();
  });

  it('does not take an order from a visit, a parent message or a prior administration', () => {
    renderPage(
      `/nurse/clinical/medication-orders/new?from_visit=v1&from_message=m1&from_administration=a1&learner_id=${LEARNER_ID}&medication_ref=MED-1`,
    );
    expect(screen.getByLabelText(/learner record id/i)).toHaveValue('');
    expect(screen.getByLabelText(/medication catalogue reference/i)).toHaveValue('');
    expect(api.post).not.toHaveBeenCalled();
  });

  it('requires the exact learner and every reference before sending', async () => {
    expect(toOrderInput({ learner_id: 'amara', medication_ref: 'M', dose_instruction_ref: 'D', safety_review_ref: 'S' })).toBeNull();
    expect(toOrderInput({ learner_id: LEARNER_ID, medication_ref: 'M', dose_instruction_ref: 'D', safety_review_ref: '' })).toBeNull();
    renderPage();
    await userEvent.click(screen.getByRole('button', { name: /record order/i }));
    expect(api.post).not.toHaveBeenCalled();
    expect(screen.getByText(/exact learner record id/i)).toBeInTheDocument();
  });

  it('records one order with intent_id equal to the Idempotency-Key and records no dose', async () => {
    api.post.mockResolvedValueOnce({ data: { id: ORDER_ID, learner_id: LEARNER_ID, version: 1 } });
    renderPage();
    await fillValidOrder();
    await userEvent.click(screen.getByRole('button', { name: /record order/i }));
    expect(await screen.findByText(/order recorded/i)).toBeInTheDocument();
    expect(screen.getByText(/no dose has been recorded/i)).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledTimes(1);
    const [path, body, config] = api.post.mock.calls[0];
    expect(path).toBe('/clinical/medication-orders');
    expect(body).toMatchObject({
      learner_id: LEARNER_ID,
      medication_ref: 'MED-0042',
      dose_instruction_ref: 'DOSE-STMT-7',
      safety_review_ref: 'SR-19',
    });
    expect(Object.keys(body)).not.toContain('dose');
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(api.post.mock.calls.some(([p]) => String(p).includes('/administrations'))).toBe(false);
  });

  it('shows denied when the actor is not a prescriber (403 by code)', async () => {
    api.post.mockRejectedValueOnce(apiError(403, 'FORBIDDEN'));
    renderPage();
    await fillValidOrder();
    await userEvent.click(screen.getByRole('button', { name: /record order/i }));
    expect(await screen.findByText(/no clinical access/i)).toBeInTheDocument();
  });

  it('shows the typed safety-input refusal', async () => {
    api.post.mockRejectedValueOnce(apiError(422, 'SAFETY_INPUT_MISSING'));
    renderPage();
    await fillValidOrder();
    await userEvent.click(screen.getByRole('button', { name: /record order/i }));
    expect(await screen.findByText(/reviewed safety input for this order is missing/i)).toBeInTheDocument();
    expect(screen.getByText(/support reference: SAFETY_INPUT_MISSING/i)).toBeInTheDocument();
  });

  it('shows "not available in this release" for the release-disabled response', async () => {
    api.post.mockRejectedValueOnce(apiError(503, 'RELEASE_AUTHORITY_UNAVAILABLE'));
    renderPage();
    await fillValidOrder();
    await userEvent.click(screen.getByRole('button', { name: /record order/i }));
    expect(await screen.findByText(/not available in this release/i)).toBeInTheDocument();
  });

  it('is online only: offline shows the notice, disables recording and saves nothing', async () => {
    net.online = false;
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    renderPage();
    expect(screen.getByText(/you're offline\. nothing was saved/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /record order/i })).toBeDisabled();
    await waitFor(() => expect(api.post).not.toHaveBeenCalled());
    expect(setItem).not.toHaveBeenCalled();
    setItem.mockRestore();
  });
});
