/**
 * US-07.8 (BP-HEALTH-BILLING-001): clinic billing screen behaviour.
 * Written for the batch run; not executed by the authoring group.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

type Item = { service_item_ref: string; label: string; currencies: string[] };
type Payer = { payer_ref: string; label: string };
const state = vi.hoisted(() => ({
  items: { options: [] as Item[], available: false },
  payers: { options: [] as Payer[], available: false },
}));

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { post: vi.fn(), patch: vi.fn() },
}));

vi.mock('@/hooks/clinical/useClinicalBilling', async () => {
  const actual = await vi.importActual<typeof import('@/hooks/clinical/useClinicalBilling')>(
    '@/hooks/clinical/useClinicalBilling',
  );
  return {
    ...actual,
    useClinicalServiceItems: () => state.items,
    useClinicalPayers: () => state.payers,
  };
});

import { backendApi } from '@/lib/api/backendApi';
import ClinicalBillingPage from '@/pages/clinical/billing/ClinicalBillingPage';

const LEARNER = '6f1c2d3e-4a5b-4c6d-8e7f-901234567890';
const ENCOUNTER = '9c1c2d3e-4a5b-4c6d-8e7f-901234567893';
const post = backendApi.post as unknown as ReturnType<typeof vi.fn>;
const CLINICAL_WORDS = /diagnos|treatment|medication|prescri|symptom|complaint|allerg/i;

function renderPage() {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter
        initialEntries={[`/clinical/billing?learner_id=${LEARNER}&encounter_id=${ENCOUNTER}`]}
      >
        <ClinicalBillingPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function fill() {
  const user = userEvent.setup();
  await user.click(screen.getByRole('combobox', { name: /approved service item/i }));
  await user.click(await screen.findByRole('option', { name: 'Clinic consultation' }));
  await user.click(screen.getByRole('combobox', { name: /currency/i }));
  await user.click(await screen.findByRole('option', { name: 'XOF' }));
  await user.type(screen.getByRole('textbox', { name: /amount/i }), '1500.00');
  await user.click(screen.getByRole('combobox', { name: /payer/i }));
  await user.click(await screen.findByRole('option', { name: 'Guardian account' }));
  return user;
}

const obligation = (over: Record<string, unknown>) => ({
  data: {
    id: 'ob1',
    service_item_ref: 'consult',
    currency_code: 'XOF',
    amount: '1500.00',
    payer_ref: 'payer-1',
    obligation_state: 'open',
    dispatch_state: 'sent',
    replayed: false,
    ...over,
  },
});
const envelope = (code: string) => ({ response: { data: { success: false, error: { code } } } });

describe('BPA-CLINICAL US-07.8', () => {
  beforeEach(() => {
    post.mockReset();
    state.items = {
      options: [{ service_item_ref: 'consult', label: 'Clinic consultation', currencies: ['XOF'] }],
      available: true,
    };
    state.payers = { options: [{ payer_ref: 'payer-1', label: 'Guardian account' }], available: true };
  });

  it('BP-HEALTH-BILLING-AC-001: without an approved item and payer nothing can be charged', () => {
    state.items = { options: [], available: false };
    state.payers = { options: [], available: false };
    renderPage();
    expect(screen.getByRole('button', { name: 'Create charge' })).toBeDisabled();
    expect(post).not.toHaveBeenCalled();
  });

  it('BP-HEALTH-BILLING-AC-001: the finance screen carries no clinical text field or wording', () => {
    const { container } = renderPage();
    expect(container.textContent ?? '').not.toMatch(CLINICAL_WORDS);
    expect(screen.queryByRole('textbox', { name: CLINICAL_WORDS })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: CLINICAL_WORDS })).not.toBeInTheDocument();
  });

  it('BP-HEALTH-BILLING-AC-001: sends only the minimum financial fields with an Idempotency-Key bound to the intent', async () => {
    post.mockResolvedValueOnce(obligation({}));
    renderPage();
    const user = await fill();
    await user.click(screen.getByRole('button', { name: 'Create charge' }));
    const outcome = await screen.findByTestId('obligation-outcome');

    const [path, body, config] = post.mock.calls[0];
    expect(path).toBe('/clinical/obligations');
    expect(body).toEqual({
      learner_id: LEARNER,
      encounter_id: ENCOUNTER,
      intent_id: expect.any(String),
      service_item_ref: 'consult',
      currency_code: 'XOF',
      amount: '1500.00',
      payer_ref: 'payer-1',
    });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(screen.getByTestId('obligation-amount')).toHaveTextContent('XOF 1500.00');
    expect(outcome).toHaveTextContent('A charge never confirms whether any care was given or worked.');
    expect(outcome.textContent ?? '').not.toMatch(CLINICAL_WORDS);
  });

  it('BP-HEALTH-BILLING-AC-001: PAYER_AUTHORITY_MISSING is shown as a refusal', async () => {
    post.mockRejectedValueOnce(envelope('PAYER_AUTHORITY_MISSING'));
    renderPage();
    const user = await fill();
    await user.click(screen.getByRole('button', { name: 'Create charge' }));
    expect(await screen.findByTestId('error-refused')).toHaveTextContent(
      "Nothing was charged. This payer doesn't have current authority.",
    );
  });

  it('BP-HEALTH-BILLING-AC-001: ITEM_NOT_APPROVED is shown as a refusal', async () => {
    post.mockRejectedValueOnce(envelope('ITEM_NOT_APPROVED'));
    renderPage();
    const user = await fill();
    await user.click(screen.getByRole('button', { name: 'Create charge' }));
    expect(await screen.findByTestId('error-refused')).toHaveTextContent(
      "Nothing was charged. This service item isn't approved in this currency.",
    );
  });

  it('BP-HEALTH-BILLING-AC-001: an indeterminate hand-off is shown as unconfirmed and the submit is disabled', async () => {
    post.mockResolvedValueOnce(obligation({ dispatch_state: 'indeterminate' }));
    renderPage();
    const user = await fill();
    await user.click(screen.getByRole('button', { name: 'Create charge' }));

    expect(await screen.findByTestId('obligation-handoff-chip')).toHaveTextContent('Hand-off unconfirmed');
    expect(screen.getByTestId('obligation-unconfirmed')).toHaveTextContent("Don't submit this charge again.");
    expect(screen.getByRole('button', { name: 'Create charge' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Create another charge' })).not.toBeInTheDocument();
  });

  it('BP-HEALTH-BILLING-AC-001: a generic conflict charges nothing and stays non-repeatable', async () => {
    post.mockRejectedValueOnce(envelope('CONFLICT'));
    renderPage();
    const user = await fill();
    await user.click(screen.getByRole('button', { name: 'Create charge' }));
    expect(await screen.findByTestId('error-conflict')).toHaveTextContent('Nothing new was charged.');
    expect(screen.getByRole('button', { name: 'Create charge' })).toBeDisabled();
  });

  it('BP-HEALTH-BILLING-AC-001: shows the release-disabled response as not available in this release', async () => {
    post.mockRejectedValueOnce(envelope('RELEASE_AUTHORITY_UNAVAILABLE'));
    renderPage();
    const user = await fill();
    await user.click(screen.getByRole('button', { name: 'Create charge' }));
    expect(await screen.findByTestId('release-unavailable')).toHaveTextContent('Not available in this release');
    expect(screen.getByRole('button', { name: 'Create charge' })).toBeDisabled();
  });
});
