/**
 * US-07.4 Record a medication administration
 * (BP-HEALTH-MEDICATION-ADMINISTER-AC-001). An order is not an administration;
 * wrong learner / stale order / missing check / duplicate dose are typed
 * refusals; a replay keeps one intent; missing history is not proof.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
const net = vi.hoisted(() => ({ online: true }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => net.online }));
vi.mock('@/lib/clinical/clinical-release-gate', () => ({
  isClinicalOperationAdmitted: () => true,
  isClinicalSurfaceAdmitted: () => true,
  CLINICAL_RELEASE_OPERATIONS: [],
}));

import MedicationAdministrationPage from '@/pages/clinical/medication/MedicationAdministrationPage';
import { CLINICAL_ERROR_COPY } from '@/lib/clinical/clinical-errors';
import { NOT_RECORDED_EXPLAINED } from '@/lib/clinical/clinical-unknown-state';

const ORDER_ID = '33333333-3333-4333-8333-333333333333';
const LEARNER_ID = '22222222-2222-4222-8222-222222222222';

const order = (version: number, overrides: Record<string, unknown> = {}) => ({
  id: ORDER_ID,
  learner_id: LEARNER_ID,
  learner_name: 'Kwame Asante',
  version,
  medication_ref: 'MED-0042',
  dose_instruction_ref: 'DOSE-STMT-7',
  required_check_codes: ['IDENTITY', 'ALLERGY'],
  administration_count: 0,
  ...overrides,
});

const apiError = (status: number, code: string, details?: Record<string, unknown>) => ({
  response: {
    status,
    data: { success: false, data: null, error: { code, message: 'x', ...(details && { details }) } },
  },
});

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/nurse/clinical/medication-orders/${ORDER_ID}/administrations/new`]}>
        <Routes>
          <Route
            path="/nurse/clinical/medication-orders/:orderId/administrations/new"
            element={<MedicationAdministrationPage />}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function completeForm(learner = LEARNER_ID) {
  await userEvent.type(await screen.findByLabelText(/learner record id/i), learner);
  await userEvent.click(screen.getByRole('checkbox', { name: /IDENTITY/ }));
  await userEvent.click(screen.getByRole('checkbox', { name: /ALLERGY/ }));
}

const recordButton = () => screen.getByRole('button', { name: /record dose/i });

beforeEach(() => {
  api.get.mockReset();
  api.post.mockReset();
  net.online = true;
});

describe('US-07.4 medication administration', () => {
  it('reads the current order and shows no history as "not recorded", never "not given"', async () => {
    api.get.mockResolvedValueOnce({ data: order(3) });
    renderPage();
    expect(await screen.findByText(/current order · version 3/i)).toBeInTheDocument();
    expect(screen.getByText(new RegExp(NOT_RECORDED_EXPLAINED.replace('.', '\\.')))).toBeInTheDocument();
    expect(screen.queryByText(/not given/i)).toBeNull();
    expect(api.get).toHaveBeenCalledWith(`/clinical/medication-orders/${ORDER_ID}`);
  });

  it('blocks recording until every required check is confirmed (nothing pre-confirmed)', async () => {
    api.get.mockResolvedValueOnce({ data: order(1) });
    renderPage();
    const identity = await screen.findByRole('checkbox', { name: /IDENTITY/ });
    expect(identity).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: /ALLERGY/ })).not.toBeChecked();
    expect(screen.getByText(/check required/i)).toBeInTheDocument();
    expect(recordButton()).toBeDisabled();
    await completeForm();
    expect(recordButton()).toBeEnabled();
  });

  it('shows the "check required" blocking state when the order carries no check list', async () => {
    api.get.mockResolvedValueOnce({ data: order(1, { required_check_codes: null }) });
    renderPage();
    expect(await screen.findByText(/required checks for this order are not available/i)).toBeInTheDocument();
    expect(recordButton()).toBeDisabled();
  });

  it('records one administration against the order version read, with the nurse-entered learner', async () => {
    api.get.mockResolvedValueOnce({ data: order(2) });
    api.post.mockResolvedValueOnce({ data: { id: 'a1', order_id: ORDER_ID, order_version: 2 } });
    renderPage();
    await completeForm();
    await userEvent.click(recordButton());
    expect(await screen.findByText(/dose recorded/i)).toBeInTheDocument();
    const [path, body, config] = api.post.mock.calls[0];
    expect(path).toBe(`/clinical/medication-orders/${ORDER_ID}/administrations`);
    expect(body).toMatchObject({ learner_id: LEARNER_ID, order_version: 2 });
    expect(body.checks).toEqual([
      { check_code: 'IDENTITY', passed: true },
      { check_code: 'ALLERGY', passed: true },
    ]);
    expect(Object.keys(body)).not.toContain('dose');
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it.each([
    ['CLINICAL.WRONG_LEARNER', CLINICAL_ERROR_COPY.wrong_learner],
    ['CLINICAL.ORDER_VERSION.STALE', CLINICAL_ERROR_COPY.order_version_stale],
    ['CLINICAL.CHECK.MISSING', CLINICAL_ERROR_COPY.check_missing],
  ])('shows the typed refusal banner for %s', async (code, copy) => {
    api.get.mockResolvedValueOnce({ data: order(1) });
    api.post.mockRejectedValueOnce(apiError(422, code));
    renderPage();
    await completeForm();
    await userEvent.click(recordButton());
    const banner = await screen.findByText(copy);
    expect(banner.closest('[role="alert"]')).not.toBeNull();
    expect(screen.getByText(`Support reference: ${code}`)).toBeInTheDocument();
  });

  it('re-reads the current order after ORDER_VERSION_STALE and requires the checks again', async () => {
    api.get.mockResolvedValueOnce({ data: order(1) });
    api.get.mockResolvedValueOnce({ data: order(2) });
    api.post.mockRejectedValueOnce(apiError(422, 'CLINICAL.ORDER_VERSION.STALE'));
    renderPage();
    await completeForm();
    await userEvent.click(recordButton());
    await userEvent.click(await screen.findByRole('button', { name: /open the current order/i }));
    expect(await screen.findByText(/current order · version 2/i)).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /IDENTITY/ })).not.toBeChecked();
    expect(recordButton()).toBeDisabled();
  });

  it('shows the duplicate-dose warning and does not record again', async () => {
    api.get.mockResolvedValueOnce({ data: order(1) });
    api.post.mockRejectedValueOnce(apiError(409, 'CLINICAL.DUPLICATE_DOSE'));
    renderPage();
    await completeForm();
    await userEvent.click(recordButton());
    expect(await screen.findByText(/duplicate dose/i)).toBeInTheDocument();
    expect(screen.getByText(CLINICAL_ERROR_COPY.duplicate_dose)).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledTimes(1);
  });

  it('replays the same intent after a lost response so the dose collapses to one event', async () => {
    api.get.mockResolvedValue({ data: order(1) });
    api.post.mockRejectedValueOnce({ request: {}, message: 'timeout' });
    api.post.mockResolvedValueOnce({ data: { id: 'a1', order_id: ORDER_ID, order_version: 1, replayed: true } });
    renderPage();
    await completeForm();
    await userEvent.click(recordButton());
    await userEvent.click(await screen.findByRole('button', { name: /retry/i }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(api.post.mock.calls[1][1].intent_id).toBe(api.post.mock.calls[0][1].intent_id);
    expect(await screen.findByText(/dose recorded/i)).toBeInTheDocument();
  });

  it('is online only: offline shows the notice and sends nothing', async () => {
    net.online = false;
    api.get.mockResolvedValueOnce({ data: order(1) });
    renderPage();
    expect(await screen.findByText(/you're offline\. nothing was saved/i)).toBeInTheDocument();
    await completeForm();
    expect(recordButton()).toBeDisabled();
    expect(api.post).not.toHaveBeenCalled();
  });
});
