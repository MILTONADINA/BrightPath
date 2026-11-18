/**
 * US-10.3 row anchor (VITEST-CASE, visible projection only). The support plan
 * tab saves plan versions against the version it last saved, shares exactly
 * one action with a teacher (no notes, goals or case detail in the request),
 * lets the share be withdrawn, and keeps the safety-action form available.
 * Consent and assignment revocation are proven by the backend row specs.
 * Written, not run (owner order 2026-11-10).
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPut = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    put: (...args: unknown[]) => mockPut(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

import SupportPlanTab from './workspace/SupportPlanTab';

const CASE_ID = '60000000-0000-4000-8000-000000000001';
const TEACHER = '70000000-0000-4000-8000-000000000003';
const SHARE = { id: '90000000-0000-4000-8000-000000000001', recipient_principal_id: TEACHER, state: 'SHARED' };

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

describe('US-10.3 support plan tab', () => {
  it('BP-COUNSEL-SUPPORT-PLAN-AC-001: A support action shared with a teacher excludes confidential case', async () => {
    mockPost.mockResolvedValue({ data: SHARE });
    mockDelete.mockResolvedValue({ data: undefined });
    renderWith(<SupportPlanTab caseId={CASE_ID} />);

    const form = screen.getByRole('form', { name: 'Share a support action' });
    const share = within(form).getByRole('button', { name: 'Share action' });
    expect(share).toBeDisabled();
    fireEvent.change(within(form).getByLabelText(/Action for the teacher/), {
      target: { value: 'Allow a quiet seat near the door' },
    });
    fireEvent.change(within(form).getByLabelText(/Teacher \(principal id\)/), { target: { value: TEACHER } });
    fireEvent.change(within(form).getByLabelText(/Consent reference/), { target: { value: 'consent-2026-11' } });
    expect(share).toBeEnabled();
    fireEvent.click(share);

    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    const [url, body, config] = mockPost.mock.calls[0];
    expect(url).toBe(`/counseling/cases/${CASE_ID}/support-plan/actions`);
    expect(Object.keys(body).sort()).toEqual(['action', 'consent_ref', 'intent_id', 'recipient_principal_id']);
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);

    const status = await within(form).findByRole('status');
    expect(within(status).getByTestId('counseling-status-chip')).toHaveTextContent('Shared');
    fireEvent.click(within(status).getByRole('button', { name: 'Withdraw share' }));
    await waitFor(() => expect(mockDelete).toHaveBeenCalledTimes(1));
    expect(mockDelete.mock.calls[0][0]).toBe(
      `/counseling/cases/${CASE_ID}/support-plan/actions/${SHARE.id}/share`
    );
    expect(await within(form).findByText('Withdrawn')).toBeInTheDocument();
  });

  it('keeps the safety action form available beside the share controls', () => {
    renderWith(<SupportPlanTab caseId={CASE_ID} />);
    expect(screen.getByRole('form', { name: 'Record a safety action' })).toBeInTheDocument();
  });

  it('saves plan versions against the version this screen last saved', async () => {
    mockPut
      .mockResolvedValueOnce({ data: { case_id: CASE_ID, version: 1, goals: ['Attend weekly check-in'] } })
      .mockResolvedValueOnce({ data: { case_id: CASE_ID, version: 2, goals: ['Attend weekly check-in', 'Join a club'] } });
    renderWith(<SupportPlanTab caseId={CASE_ID} />);

    fireEvent.change(screen.getByLabelText('Goal 1'), { target: { value: 'Attend weekly check-in' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save plan version' }));
    expect(await screen.findByText('Saved as version 1.')).toBeInTheDocument();
    expect(mockPut.mock.calls[0][1]).not.toHaveProperty('base_version');

    fireEvent.click(screen.getByRole('button', { name: 'Add goal' }));
    fireEvent.change(screen.getByLabelText('Goal 2'), { target: { value: 'Join a club' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save plan version' }));
    expect(await screen.findByText('Saved as version 2.')).toBeInTheDocument();
    expect(mockPut.mock.calls[1][1]).toMatchObject({ base_version: 1 });
    expect(mockPut.mock.calls[1][0]).toBe(`/counseling/cases/${CASE_ID}/support-plan`);
  });

  it('says plainly when the recipient is not a current class teacher', async () => {
    mockPost.mockRejectedValue(failure(403, 'COUNSELING.RECIPIENT.NOT_RELATED'));
    renderWith(<SupportPlanTab caseId={CASE_ID} />);
    const form = screen.getByRole('form', { name: 'Share a support action' });
    fireEvent.change(within(form).getByLabelText(/Action for the teacher/), { target: { value: 'Seat' } });
    fireEvent.change(within(form).getByLabelText(/Teacher \(principal id\)/), { target: { value: TEACHER } });
    fireEvent.change(within(form).getByLabelText(/Consent reference/), { target: { value: 'c-1' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Share action' }));
    expect(await screen.findByText(/not a current class teacher/)).toBeInTheDocument();
  });

  it('renders the offline banner and offers no save control', () => {
    Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: false });
    renderWith(<SupportPlanTab caseId={CASE_ID} />);
    expect(screen.getByText('Online required; nothing is saved on this device')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save plan version' })).not.toBeInTheDocument();
  });
});
