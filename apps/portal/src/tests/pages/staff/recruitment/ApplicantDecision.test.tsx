import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// Spec: features/feature-32-recruitment.md US-32.4,
// BP-RECRUITMENT-HUMAN-DECISION-AC-001/AC-002 and UX Content ("Dialog for
// decision ... with required reasons"): a person records one decision with
// criterion-linked reasons and a conflict declaration, bound to the packet's
// version, criteria revision and evidence digest; nothing pre-fills an outcome.

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));

import ApplicantDecision from '@/pages/staff/recruitment/ApplicantDecision';

const DIGEST = 'e'.repeat(64);
const REQUISITION = { id: 'req-1', purpose: 'Mathematics teacher', version_no: 1, revision: 4, status: 'published', essential_criteria: ['Subject knowledge'] };
const ITEM = { id: 'app-1', full_name: 'Amina Otieno', status: 'submitted' };
const PACKET = {
  application_id: 'app-1', status: 'submitted', version: 2, requisition_id: 'req-1', requisition_revision: 4,
  criteria_revision: 4, duplicate_review_flag: false, fields: { full_name: 'Amina Otieno' },
  checks: [], excluded_check_count: 0, evidence_digest: DIGEST,
};
const DECISION_ID = '0d000000-0000-4000-8000-00000000000d';

function mockReads(packet = PACKET) {
  get.mockImplementation((url: string) => {
    if (url === '/recruitment/requisitions') return Promise.resolve({ data: { data: [REQUISITION], has_more: false, next_after: null } });
    if (url === '/recruitment/requisitions/req-1/applications') return Promise.resolve({ data: { data: [ITEM], has_more: false, next_after: null } });
    if (url === '/recruitment/applications/app-1/packet') return Promise.resolve({ data: packet });
    if (url === `/recruitment/decisions/${DECISION_ID}/appeals`) {
      return Promise.resolve({ data: { data: [{ id: 'ap-1', decision_id: DECISION_ID, kind: 'appeal', statement: 'Please reconsider', original_retained: true, original_outcome: 'decline', recorded_at: '2026-11-02T00:00:00Z' }], has_more: false, next_after: null } });
    }
    return Promise.reject(new Error(`unexpected GET ${url}`));
  });
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ThemeProvider theme={lightTheme}><MemoryRouter><ApplicantDecision /></MemoryRouter></ThemeProvider>
    </QueryClientProvider>,
  );
}

async function pick() {
  fireEvent.mouseDown(await screen.findByLabelText('Requisition'));
  fireEvent.click(await screen.findByRole('option', { name: /Mathematics teacher/ }));
  await waitFor(() => expect(screen.getByLabelText('Application')).not.toHaveAttribute('aria-disabled', 'true'));
  fireEvent.mouseDown(screen.getByLabelText('Application'));
  fireEvent.click(await screen.findByRole('option', { name: /Amina Otieno/ }));
}

async function openDialog() {
  await pick();
  const button = await screen.findByRole('button', { name: 'Record decision' });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
  return screen.findByRole('dialog', { name: 'Record decision' });
}

beforeEach(() => {
  get.mockReset();
  post.mockReset();
  mockReads();
});

describe('US-32.4 ApplicantDecision', () => {
  it('US-32.4 starts with no outcome selected and requires a reason and a conflict declaration', async () => {
    renderPage();
    const dialog = await openDialog();
    expect(within(dialog).getByRole('radio', { name: 'Proceed' })).not.toBeChecked();
    expect(within(dialog).getByRole('radio', { name: 'Decline' })).not.toBeChecked();
    const submit = within(dialog).getByRole('button', { name: 'Record decision' });
    expect(submit).toBeDisabled();
    fireEvent.click(within(dialog).getByRole('radio', { name: 'Decline' }));
    fireEvent.change(within(dialog).getByLabelText('Reason 1'), { target: { value: 'No subject degree' } });
    expect(submit).toBeDisabled();
  });

  it('US-32.4 records one decision bound to the packet version, criteria revision and evidence digest', async () => {
    post.mockResolvedValue({ data: { id: DECISION_ID, application_id: 'app-1', outcome: 'decline', reasons: ['x'], criteria_revision: 4 } });
    renderPage();
    const dialog = await openDialog();
    fireEvent.click(within(dialog).getByRole('radio', { name: 'Decline' }));
    fireEvent.mouseDown(within(dialog).getByLabelText('Criterion for reason 1'));
    fireEvent.click(await screen.findByRole('option', { name: 'Subject knowledge' }));
    fireEvent.change(within(dialog).getByLabelText('Reason 1'), { target: { value: 'No subject degree' } });
    fireEvent.click(within(dialog).getByRole('checkbox'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Record decision' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe('/recruitment/applications/app-1/decisions');
    expect(body).toMatchObject({
      application_version: 2,
      criteria_revision: 4,
      evidence_digest: DIGEST,
      outcome: 'decline',
      reasons: ['[Subject knowledge] No subject degree'],
    });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(await screen.findByText(/No offer, notification or account was created/)).toBeInTheDocument();
    expect(await screen.findByText('Please reconsider')).toBeInTheDocument();
  });

  it('US-32.4 shows the backend refusal for stale evidence without claiming a decision', async () => {
    post.mockRejectedValue({ response: { status: 409, data: { error: { code: 'RECRUITMENT.DECISION.STALE_EVIDENCE', message: 'Evidence changed' } }, headers: { 'x-request-id': 'corr-9' } } });
    renderPage();
    const dialog = await openDialog();
    fireEvent.click(within(dialog).getByRole('radio', { name: 'Proceed' }));
    fireEvent.mouseDown(within(dialog).getByLabelText('Criterion for reason 1'));
    fireEvent.click(await screen.findByRole('option', { name: 'Subject knowledge' }));
    fireEvent.change(within(dialog).getByLabelText('Reason 1'), { target: { value: 'Strong practice' } });
    fireEvent.click(within(dialog).getByRole('checkbox'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Record decision' }));
    expect(await screen.findByText('Code: RECRUITMENT.DECISION.STALE_EVIDENCE')).toBeInTheDocument();
    expect(screen.getByText('corr-9')).toBeInTheDocument();
    expect(screen.queryByText(/Decision recorded/)).toBeNull();
  });

  it('US-32.4 refuses to open the decision form for a withdrawn application', async () => {
    mockReads({ ...PACKET, status: 'withdrawn' });
    renderPage();
    await pick();
    expect(await screen.findByText('The applicant withdrew. No decision can be recorded.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Record decision' })).toBeDisabled();
  });

  it('US-32.4 lists appeals for a decision reference and states the original is retained', async () => {
    renderPage();
    fireEvent.change(await screen.findByLabelText('Decision reference'), { target: { value: DECISION_ID } });
    fireEvent.click(screen.getByRole('button', { name: 'Show appeals' }));
    expect(await screen.findByText('Please reconsider')).toBeInTheDocument();
    expect(screen.getByText(/original decision retained/)).toBeInTheDocument();
  });
});
