/**
 * US-10.5 row anchor (VITEST-CASE, visible projection only). Safeguarding
 * holds are listed by purpose and state only (never content), a hold needs a
 * valid purpose code and a retention authority reference, release needs its
 * own authority reference and is refused while a legal hold is active, and
 * there is no legal-hold lift control. Access and expiry clauses are proven
 * by the backend row specs. Written, not run (owner order 2026-11-10).
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

import SafeguardingTab from './workspace/SafeguardingTab';

const CASE_ID = '60000000-0000-4000-8000-000000000001';
const HOLD = {
  id: 'b1000000-0000-4000-8000-000000000001',
  purpose: 'safeguarding_evidence',
  retention_authority_ref: 'policy-v3/sg-7y',
  legal_hold: true,
  state: 'ACTIVE',
  placed_at: '2026-11-10T08:00:00.000Z',
  released_at: null,
};

function renderWith(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

function failure(status: number, code: string) {
  return Object.assign(new Error('failed'), { response: { status, data: { code } } });
}

beforeEach(() => {
  vi.clearAllMocks();
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: true });
});

describe('US-10.5 safeguarding tab', () => {
  it('BP-COUNSEL-SAFEGUARDING-EVIDENCE-AC-001: Ordinary note editing cannot destroy held evidence or expose it', async () => {
    mockGet.mockResolvedValue({
      data: {
        // Extra content a faulty backend might send must still not render.
        items: [{ ...HOLD, evidence_body: 'held evidence text' }],
        next_cursor: null,
      },
    });
    mockPost.mockRejectedValue(failure(409, 'COUNSELING.LEGAL_HOLD.ACTIVE'));
    renderWith(<SafeguardingTab caseId={CASE_ID} />);

    const list = await screen.findByRole('list', { name: 'Safeguarding holds' });
    expect(within(list).getByText('safeguarding_evidence')).toBeInTheDocument();
    expect(within(list).getByText('Legal hold')).toBeInTheDocument();
    expect(within(list).getByTestId('counseling-status-chip')).toHaveTextContent('Active');
    expect(screen.queryByText('held evidence text')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /lift/i })).not.toBeInTheDocument();
    expect(mockGet).toHaveBeenCalledWith(`/counseling/cases/${CASE_ID}/safeguarding-holds`, {
      params: { limit: 25 },
    });

    fireEvent.click(within(list).getByRole('button', { name: 'Release hold safeguarding_evidence' }));
    const releaseForm = screen.getByRole('form', { name: 'Release a hold' });
    const confirm = within(releaseForm).getByRole('button', { name: 'Release hold' });
    expect(confirm).toBeDisabled();
    fireEvent.change(within(releaseForm).getByLabelText(/Release authority reference/), {
      target: { value: 'board-minute-12' },
    });
    fireEvent.click(confirm);

    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    const [url, body, config] = mockPost.mock.calls[0];
    expect(url).toBe(`/counseling/cases/${CASE_ID}/safeguarding-holds/${HOLD.id}/release`);
    expect(body).toEqual({ authority_ref: 'board-minute-12' });
    expect(config.headers['Idempotency-Key']).toEqual(expect.any(String));
    expect(await within(releaseForm).findByRole('alert')).toHaveTextContent(
      'A legal hold is active. The evidence cannot be released and nothing was changed.'
    );
  });

  it('requires a valid purpose code and an authority reference before placing a hold', async () => {
    mockGet.mockResolvedValue({ data: { items: [], next_cursor: null } });
    mockPost.mockResolvedValue({ data: { ...HOLD, legal_hold: false } });
    renderWith(<SafeguardingTab caseId={CASE_ID} />);

    expect(await screen.findByText('No safeguarding holds on this case.')).toBeInTheDocument();
    const form = screen.getByRole('form', { name: 'Place a hold' });
    const place = within(form).getByRole('button', { name: 'Place hold' });
    expect(place).toBeDisabled();

    fireEvent.change(within(form).getByLabelText(/Purpose code/), { target: { value: '9 bad purpose' } });
    fireEvent.change(within(form).getByLabelText(/Retention authority reference/), {
      target: { value: 'policy-v3/sg-7y' },
    });
    expect(place).toBeDisabled();
    fireEvent.change(within(form).getByLabelText(/Purpose code/), { target: { value: 'safeguarding_evidence' } });
    expect(place).toBeEnabled();
    fireEvent.click(place);

    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    const [url, body, config] = mockPost.mock.calls[0];
    expect(url).toBe(`/counseling/cases/${CASE_ID}/safeguarding-holds`);
    expect(body).toMatchObject({
      purpose: 'safeguarding_evidence',
      retention_authority_ref: 'policy-v3/sg-7y',
      legal_hold: false,
    });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('renders its own denied state on 403 without listing any hold', async () => {
    mockGet.mockRejectedValue(failure(403, 'AUTH.CAPABILITY.MISSING'));
    renderWith(<SafeguardingTab caseId={CASE_ID} />);
    expect(await screen.findByText('Not available')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Safeguarding holds' })).not.toBeInTheDocument();
  });
});
