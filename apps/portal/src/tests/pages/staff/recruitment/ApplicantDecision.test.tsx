import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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
    if (url === '/recruitment/applications/app-1/decisions') {
      return Promise.resolve({ data: { data: [{ id: DECISION_ID, application_id: 'app-1', outcome: 'decline', reasons: ['x'], criteria_revision: 4, recorded_at: '2026-11-01T00:00:00Z' }], has_more: false, next_after: null } });
    }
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
  await userEvent.click(await screen.findByLabelText('Requisition'));
  fireEvent.click(await screen.findByRole('option', { name: /Mathematics teacher/ }));
  await waitFor(() => expect(screen.getByLabelText('Application')).not.toHaveAttribute('aria-disabled', 'true'));
  await userEvent.click(screen.getByLabelText('Application'));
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
    await userEvent.click(within(dialog).getByLabelText('Criterion for reason 1'));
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
    await userEvent.click(within(dialog).getByLabelText('Criterion for reason 1'));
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

  it('US-32.4 lists appeals for a decision picked from the application, with nothing typed', async () => {
    renderPage();
    await pick();
    const region = document.querySelector('[aria-label="Find appeals"]') as HTMLElement;
    await userEvent.click(await within(region).findByLabelText('Decision'));
    expect(within(region).queryByRole('textbox')).toBeNull();
    fireEvent.click(await screen.findByRole('option', { name: /decline · criteria revision 4/ }));
    expect(await screen.findByText('Please reconsider')).toBeInTheDocument();
    expect(screen.getByText(/original decision retained/)).toBeInTheDocument();
  });
});

// D4 journey anchors (features/anchors/BPA-RECRUITMENT.json, PRODUCT-D4 VITEST
// rows). The case names below are the contract strings and must stay verbatim.
describe('D4 journey anchors: ApplicantDecision', () => {
  it('journey: BP-RECRUITMENT-HUMAN-DECISION-AC-001: A completeness or factual calculation cannot auto-rank, recommend', async () => {
    renderPage();
    await pick();
    expect(await screen.findByText('Amina Otieno', { selector: 'dd' })).toBeInTheDocument();
    const packetRegion = document.querySelector('[aria-label="Reviewer packet"]') as HTMLElement;
    expect(packetRegion).not.toBeNull();
    // No score, rank, recommendation or fit inference appears in the packet, as text or as a column.
    expect(within(packetRegion).queryByText(/score|rank|recommend|culture fit|honesty|suitab|match %|total/i)).toBeNull();
    expect(within(packetRegion).queryAllByRole('columnheader')).toHaveLength(0);
    expect(within(packetRegion).queryByRole('progressbar')).toBeNull();
    // Loading the packet decides nothing: no mutation is sent until a person records one.
    expect(post).not.toHaveBeenCalled();

    // Completeness never pre-fills a decision: the outcome, reason and conflict declaration start empty.
    const open = await screen.findByRole('button', { name: 'Record decision' });
    await waitFor(() => expect(open).toBeEnabled());
    fireEvent.click(open);
    const dialog = await screen.findByRole('dialog', { name: 'Record decision' });
    expect(within(dialog).getByRole('radio', { name: 'Proceed' })).not.toBeChecked();
    expect(within(dialog).getByRole('radio', { name: 'Decline' })).not.toBeChecked();
    expect(within(dialog).getByLabelText('Reason 1')).toHaveValue('');
    expect(within(dialog).getByRole('checkbox')).not.toBeChecked();
    expect(within(dialog).getByRole('button', { name: 'Record decision' })).toBeDisabled();
    expect(within(dialog).queryByText(/recommend|suggest|rank|score/i)).toBeNull();
    expect(post).not.toHaveBeenCalled();
  });

  it('journey: BP-RECRUITMENT-HUMAN-DECISION-AC-002: An authorized conflict-checked reviewer records one decision and its source-linked reasons using', async () => {
    post
      .mockRejectedValueOnce(new Error('Network Error'))
      .mockRejectedValueOnce({ response: { status: 409, data: { error: { code: 'RECRUITMENT.DECISION.STALE_EVIDENCE', message: 'Evidence changed' } }, headers: { 'x-request-id': 'corr-stale' } } });
    renderPage();
    const dialog = await openDialog();
    const submit = within(dialog).getByRole('button', { name: 'Record decision' });

    fireEvent.click(within(dialog).getByRole('radio', { name: 'Proceed' }));
    // A reason with no linked criterion cannot be recorded.
    fireEvent.change(within(dialog).getByLabelText('Reason 1'), { target: { value: 'Strong lesson plan' } });
    fireEvent.click(within(dialog).getByRole('checkbox'));
    expect(submit).toBeDisabled();
    // Link the reason to the published criterion; the conflict declaration is still required.
    fireEvent.click(within(dialog).getByRole('checkbox'));
    await userEvent.click(within(dialog).getByLabelText('Criterion for reason 1'));
    fireEvent.click(await screen.findByRole('option', { name: 'Subject knowledge' }));
    expect(submit).toBeDisabled();
    fireEvent.click(within(dialog).getByRole('checkbox'));
    expect(submit).toBeEnabled();

    fireEvent.click(submit);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe('/recruitment/applications/app-1/decisions');
    expect(body).toMatchObject({
      application_version: 2,
      criteria_revision: 4,
      evidence_digest: DIGEST,
      outcome: 'proceed',
      reasons: ['[Subject knowledge] Strong lesson plan'],
    });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);

    // The response was lost: the retry reuses the same intent, and the backend answers 409 stale.
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Record decision' })).toBeEnabled());
    fireEvent.click(within(dialog).getByRole('button', { name: 'Record decision' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1][1]).toEqual(body);
    expect(await screen.findByText('Code: RECRUITMENT.DECISION.STALE_EVIDENCE')).toBeInTheDocument();
    expect(screen.getByText('corr-stale')).toBeInTheDocument();
    expect(screen.queryByText(/Decision recorded/)).toBeNull();
    // Only the decision endpoint was called: no offer, conversion, grant or notification request.
    expect(post.mock.calls.every(([path]) => path === '/recruitment/applications/app-1/decisions')).toBe(true);
  });
});
