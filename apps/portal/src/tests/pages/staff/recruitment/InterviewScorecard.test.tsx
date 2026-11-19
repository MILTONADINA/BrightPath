import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// Spec: features/feature-32-recruitment.md US-32.3 and
// BP-RECRUITMENT-ASSESSMENT-RIGHTS-AC-001: every interviewer uses the same
// approved criterion version with minimised notes; accommodations are kept
// separate; a disputed source is flagged and excluded from decisions.

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));

import InterviewScorecard from '@/pages/staff/recruitment/InterviewScorecard';

const REQUISITION = {
  id: 'req-1', purpose: 'Mathematics teacher', version_no: 1, revision: 4, status: 'published',
  essential_criteria: ['Subject knowledge', 'Classroom practice'],
};
const ITEM = { id: 'app-1', full_name: 'Amina Otieno', status: 'submitted' };
const CHECKS = [
  { id: 'chk-1', application_id: 'app-1', kind: 'reference', basis: 'consent', source_ref: 'Ref A', verified_source: true, relevance_note: 'r', dispute_state: 'open', audience: 'restricted', usable_for_decision: false, recorded_at: '2026-11-01T00:00:00Z' },
  { id: 'chk-2', application_id: 'app-1', kind: 'background', basis: 'legal_basis', source_ref: 'Ref B', verified_source: true, relevance_note: 'r', dispute_state: 'none', audience: 'restricted', usable_for_decision: true, recorded_at: '2026-11-01T00:00:00Z' },
];

function mockReads() {
  get.mockImplementation((url: string) => {
    if (url === '/recruitment/requisitions') return Promise.resolve({ data: { data: [REQUISITION], has_more: false, next_after: null } });
    if (url === '/recruitment/requisitions/req-1/applications') return Promise.resolve({ data: { data: [ITEM], has_more: false, next_after: null } });
    if (url === '/recruitment/applications/app-1/checks') return Promise.resolve({ data: { data: CHECKS, has_more: false, next_after: null } });
    return Promise.reject(new Error(`unexpected GET ${url}`));
  });
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ThemeProvider theme={lightTheme}><MemoryRouter><InterviewScorecard /></MemoryRouter></ThemeProvider>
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

describe('US-32.3 InterviewScorecard', () => {
  it('US-32.3 scores every essential criterion against the published revision as the criterion version', async () => {
    post.mockResolvedValue({ data: { id: 'asm-1' } });
    renderPage();
    await pick();
    expect(await screen.findByText(/Criterion version: revision 4/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Subject knowledge'), { target: { value: '3' } });
    fireEvent.change(screen.getByLabelText('Classroom practice'), { target: { value: '4' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record scorecard' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe('/recruitment/applications/app-1/assessments');
    expect(body).toMatchObject({ criterion_version: 4, scores: { 'Subject knowledge': 3, 'Classroom practice': 4 } });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('US-32.3 keeps Record scorecard disabled until every criterion has a score', async () => {
    renderPage();
    await pick();
    fireEvent.change(await screen.findByLabelText('Subject knowledge'), { target: { value: '3' } });
    expect(screen.getByRole('button', { name: 'Record scorecard' })).toBeDisabled();
  });

  it('US-32.3 never shows a score total or ranking', async () => {
    renderPage();
    await pick();
    fireEvent.change(await screen.findByLabelText('Subject knowledge'), { target: { value: '3' } });
    fireEvent.change(screen.getByLabelText('Classroom practice'), { target: { value: '4' } });
    expect(screen.queryByText(/total|rank|recommend/i)).toBeNull();
  });

  it('US-32.3 records an accommodation separately from the scorecard', async () => {
    post.mockResolvedValue({ data: { id: 'acc-1' } });
    renderPage();
    await pick();
    fireEvent.change(await screen.findByLabelText('Accommodation provided'), { target: { value: 'Ground-floor room' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record accommodation' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][0]).toBe('/recruitment/applications/app-1/accommodations');
    expect(post.mock.calls[0][1]).toMatchObject({ note: 'Ground-floor room' });
    expect(post.mock.calls[0][1]).not.toHaveProperty('scores');
  });

  it('US-32.3 flags a disputed source as excluded from decisions', async () => {
    renderPage();
    await pick();
    const table = await screen.findByRole('table', { name: 'Checks' });
    const disputedRow = within(table).getByText('Ref A').closest('tr') as HTMLElement;
    expect(within(disputedRow).getByText('Disputed')).toBeInTheDocument();
    expect(within(disputedRow).getByText('No – excluded from decisions')).toBeInTheDocument();
    const cleanRow = within(table).getByText('Ref B').closest('tr') as HTMLElement;
    expect(within(cleanRow).getByText('Yes')).toBeInTheDocument();
  });

  it('US-32.3 records an applicant dispute with a stable intent', async () => {
    post.mockResolvedValue({ data: { ...CHECKS[1], dispute_state: 'open', usable_for_decision: false } });
    renderPage();
    await pick();
    fireEvent.click(await screen.findByRole('button', { name: 'Record dispute' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][0]).toBe('/recruitment/applications/app-1/checks/chk-2/disputes');
    expect(post.mock.calls[0][2].headers['Idempotency-Key']).toBe(post.mock.calls[0][1].intent_id);
  });
});

// D4 journey anchors (features/anchors/BPA-RECRUITMENT.json, PRODUCT-D4 VITEST
// rows). The case name below is the contract string and must stay verbatim.
describe('D4 journey anchors: InterviewScorecard', () => {
  it('journey: BP-RECRUITMENT-ASSESSMENT-RIGHTS-AC-001: Interviewers use the same approved criterion version and minimized notes', async () => {
    post.mockResolvedValue({ data: { id: 'asm-1' } });

    // Interviewer one scores against the published revision with minimised, bounded notes.
    const first = renderPage();
    await pick();
    expect(await screen.findByText(/Criterion version: revision 4/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Subject knowledge'), { target: { value: '3' } });
    fireEvent.change(screen.getByLabelText('Classroom practice'), { target: { value: '4' } });
    fireEvent.change(screen.getByLabelText('Interview notes (minimised)'), { target: { value: 'x'.repeat(600) } });
    expect(screen.getByLabelText('Interview notes (minimised)')).toHaveValue('x'.repeat(500));
    expect(screen.getByText(/Do not include accommodation or health details/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Record scorecard' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    first.unmount();

    // Interviewer two, in a separate session, scores the same application.
    renderPage();
    await pick();
    expect(await screen.findByText(/Criterion version: revision 4/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Subject knowledge'), { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText('Classroom practice'), { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record scorecard' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));

    const [firstBody, secondBody] = [post.mock.calls[0][1], post.mock.calls[1][1]];
    expect(post.mock.calls[0][0]).toBe('/recruitment/applications/app-1/assessments');
    expect(post.mock.calls[1][0]).toBe('/recruitment/applications/app-1/assessments');
    expect(firstBody.criterion_version).toBe(4);
    expect(secondBody.criterion_version).toBe(4);
    expect(Object.keys(firstBody.scores).sort()).toEqual(Object.keys(secondBody.scores).sort());
    expect(firstBody.notes).toHaveLength(500);
    expect(secondBody).not.toHaveProperty('notes');
    // Accommodations stay out of the scorecard payload.
    expect(firstBody).not.toHaveProperty('accommodation');
    expect(firstBody).not.toHaveProperty('note');

    // The disputed source is flagged and cannot inform a decision; the undisputed one can.
    const table = await screen.findByRole('table', { name: 'Checks' });
    const disputedRow = within(table).getByText('Ref A').closest('tr') as HTMLElement;
    expect(within(disputedRow).getByText('No – excluded from decisions')).toBeInTheDocument();
    const cleanRow = within(table).getByText('Ref B').closest('tr') as HTMLElement;
    expect(within(cleanRow).getByText('Yes')).toBeInTheDocument();
    // No total or ranking across interviewers is shown.
    expect(screen.queryByText(/total|rank|recommend/i)).toBeNull();
  });
});
