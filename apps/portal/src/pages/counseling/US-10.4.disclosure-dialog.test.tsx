/**
 * US-10.4 row anchor (VITEST-CASE, visible projection only). The disclosure
 * dialog keeps submit disabled until reason, recipient, lawful basis and at
 * least one field are all present; an emergency label never substitutes for
 * a lawful basis; with no active-policy lawful basis it cannot submit at all;
 * and a refusal shows the policy reason without case content. Recording and
 * authorizer rejection are proven by the backend row specs. Written, not run
 * (owner order 2026-11-10).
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

import DisclosureDialog from './workspace/DisclosureDialog';
import { disclosureReady } from './workspace/disclosure-fields';

const CASE_ID = '60000000-0000-4000-8000-000000000001';
const BASES = ['vital_interests', 'legal_obligation'] as const;

function renderDialog(props: Partial<{ lawfulBases: readonly string[] }> = {}) {
  const onClose = vi.fn();
  const onRequested = vi.fn();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const ui: ReactElement = (
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <DisclosureDialog
          caseId={CASE_ID}
          open
          lawfulBases={props.lawfulBases ?? BASES}
          onClose={onClose}
          onRequested={onRequested}
        />
      </MemoryRouter>
    </QueryClientProvider>
  );
  return { ...render(ui), onClose, onRequested };
}

function chooseBasis(option: string) {
  fireEvent.mouseDown(screen.getByLabelText(/Lawful basis/));
  fireEvent.click(within(screen.getByRole('listbox')).getByText(option));
}

function failure(status: number, code: string) {
  return Object.assign(new Error('failed'), { response: { status, data: { code } } });
}

beforeEach(() => {
  vi.clearAllMocks();
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: true });
});

describe('US-10.4 disclosure dialog', () => {
  it('BP-COUNSEL-DISCLOSE-AC-001: An emergency label alone cannot release a complete case', async () => {
    mockPost.mockResolvedValue({ data: { id: 'd1000000-0000-4000-8000-000000000001', state: 'PENDING' } });
    const { onRequested, onClose } = renderDialog();
    const submit = screen.getByRole('button', { name: 'Submit request' });
    expect(submit).toBeDisabled();

    // Emergency alone: still disabled.
    fireEvent.click(screen.getByLabelText(/Emergency/));
    expect(submit).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: 'Immediate risk to the learner' } });
    expect(submit).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/Recipient/), { target: { value: 'District child protection officer' } });
    expect(submit).toBeDisabled();
    fireEvent.click(screen.getByLabelText('Case status'));
    // Reason, recipient and a field, but no lawful basis: still disabled.
    expect(submit).toBeDisabled();
    chooseBasis('vital_interests');
    expect(submit).toBeEnabled();

    // Removing the only field disables it again.
    fireEvent.click(screen.getByLabelText('Case status'));
    expect(submit).toBeDisabled();
    fireEvent.click(screen.getByLabelText('Safety actions taken'));
    expect(submit).toBeEnabled();
    fireEvent.click(submit);

    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    const [url, body, config] = mockPost.mock.calls[0];
    expect(url).toBe(`/counseling/cases/${CASE_ID}/disclosures`);
    expect(body).toMatchObject({
      reason: 'Immediate risk to the learner',
      recipient: 'District child protection officer',
      lawful_basis_code: 'vital_interests',
      fields: ['safety_actions'],
      urgency: 'EMERGENCY',
    });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    await waitFor(() => expect(onRequested).toHaveBeenCalledWith(expect.objectContaining({ state: 'PENDING' })));
    expect(onClose).toHaveBeenCalled();
  });

  it('cannot submit when the active policy offers no lawful basis (deny by default)', () => {
    renderDialog({ lawfulBases: [] });
    expect(screen.getByText(/No lawful basis is available from an active counseling policy/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: 'Reason' } });
    fireEvent.change(screen.getByLabelText(/Recipient/), { target: { value: 'Recipient' } });
    fireEvent.click(screen.getByLabelText('Case status'));
    expect(screen.getByRole('button', { name: 'Submit request' })).toBeDisabled();
  });

  it('shows the stated policy reason on refusal without any case content', async () => {
    mockPost.mockRejectedValue(failure(422, 'COUNSELING.LAWFUL_BASIS.UNLISTED'));
    renderDialog();
    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: 'Reason' } });
    fireEvent.change(screen.getByLabelText(/Recipient/), { target: { value: 'Recipient' } });
    fireEvent.click(screen.getByLabelText('Case status'));
    chooseBasis('legal_obligation');
    fireEvent.click(screen.getByRole('button', { name: 'Submit request' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('That lawful basis is not listed in the active counseling policy.');
    expect(alert).not.toHaveTextContent(/note|goal/i);
  });

  it('disclosureReady requires all four inputs', () => {
    const full = { reason: 'r', recipient: 'p', basis: 'b', fields: ['case_status'] };
    expect(disclosureReady(full)).toBe(true);
    expect(disclosureReady({ ...full, reason: '  ' })).toBe(false);
    expect(disclosureReady({ ...full, recipient: '' })).toBe(false);
    expect(disclosureReady({ ...full, basis: '' })).toBe(false);
    expect(disclosureReady({ ...full, fields: [] })).toBe(false);
  });
});
