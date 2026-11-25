import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// Spec: features/feature-32-recruitment.md US-32.2 (staff side), Screen
// Requirements: "application inbox with factual completeness only (no score,
// rank or recommended column anywhere); reviewer packet showing only permitted
// evidence". States: loading, empty, error with correlation id, denied, offline.

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));

import ApplicantInbox from '@/pages/staff/recruitment/ApplicantInbox';

const REQUISITION = { id: 'req-1', purpose: 'Mathematics teacher', version_no: 1, status: 'published' };
const ITEM = {
  id: 'app-1', requisition_id: 'req-1', requisition_revision: 2, requisition_revision_changed: true, version: 1,
  status: 'submitted', full_name: 'Amina Otieno', duplicate_review_flag: true,
  submitted_at: '2026-11-01T08:00:00.000Z', withdrawn_at: null,
  completeness: { policy_version_no: 1, required_fields: ['full_name', 'availability'], missing: ['availability'], complete: false },
};
const PACKET = {
  application_id: 'app-1', status: 'submitted', version: 1, requisition_id: 'req-1', requisition_revision: 2,
  criteria_revision: 3, duplicate_review_flag: false,
  fields: { full_name: 'Amina Otieno', qualifications: 'BEd' },
  checks: [{ id: 'chk-1', kind: 'reference' }], excluded_check_count: 1, evidence_digest: 'd'.repeat(64),
};

function mockReads(inbox: unknown) {
  get.mockImplementation((url: string) => {
    if (url === '/recruitment/requisitions') return Promise.resolve({ data: { data: [REQUISITION], has_more: false, next_after: null } });
    if (url === '/recruitment/requisitions/req-1/applications') return inbox instanceof Error || (inbox as { response?: unknown }).response ? Promise.reject(inbox) : Promise.resolve({ data: inbox });
    if (url === '/recruitment/applications/app-1/packet') return Promise.resolve({ data: PACKET });
    return Promise.reject(new Error(`unexpected GET ${url}`));
  });
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ThemeProvider theme={lightTheme}><MemoryRouter><ApplicantInbox /></MemoryRouter></ThemeProvider>
    </QueryClientProvider>,
  );
}

async function chooseRequisition() {
  const picker = await screen.findByRole('combobox', { name: 'Requisition' });
  await waitFor(() => expect(picker).not.toHaveAttribute('aria-disabled', 'true'));
  fireEvent.mouseDown(picker);
  fireEvent.click(await screen.findByRole('option', { name: /Mathematics teacher/ }));
}

beforeEach(() => {
  get.mockReset();
  post.mockReset();
});

describe('US-32.2 ApplicantInbox', () => {
  it('US-32.2 lists applications with factual completeness and no score, rank or recommended column', async () => {
    mockReads({ requisition_id: 'req-1', requisition_revision: 3, data: [ITEM], has_more: false, next_after: null });
    renderPage();
    await chooseRequisition();
    const table = await screen.findByRole('table', { name: 'Application inbox' });
    expect(within(table).getByText('Amina Otieno')).toBeInTheDocument();
    expect(within(table).getByText('Missing: availability')).toBeInTheDocument();
    const headers = within(table).getAllByRole('columnheader').map((cell) => cell.textContent ?? '');
    expect(headers.join(' ')).not.toMatch(/score|rank|recommend|fit|rating/i);
  });

  it('US-32.2 asks for the inbox with a bounded keyset page', async () => {
    mockReads({ requisition_id: 'req-1', requisition_revision: 3, data: [ITEM], has_more: false, next_after: null });
    renderPage();
    await chooseRequisition();
    await screen.findByText('Amina Otieno');
    const call = get.mock.calls.find(([url]) => url === '/recruitment/requisitions/req-1/applications');
    expect(call?.[1]).toEqual({ params: { after: undefined, limit: 25 } });
  });

  it('US-32.2 marks a possible duplicate without merging and a changed requisition as a fact', async () => {
    mockReads({ requisition_id: 'req-1', requisition_revision: 3, data: [ITEM], has_more: false, next_after: null });
    renderPage();
    await chooseRequisition();
    expect(await screen.findByText('Possible duplicate')).toBeInTheDocument();
    expect(screen.getByText('Requisition changed since applying')).toBeInTheDocument();
  });

  it('US-32.2 opens the reviewer packet with permitted fields and excluded checks counted, not shown', async () => {
    mockReads({ requisition_id: 'req-1', requisition_revision: 3, data: [ITEM], has_more: false, next_after: null });
    renderPage();
    await chooseRequisition();
    fireEvent.click(await screen.findByRole('button', { name: 'Open packet for Amina Otieno' }));
    const packet = await screen.findByLabelText('Reviewer packet');
    expect(await within(packet).findByText('BEd')).toBeInTheDocument();
    expect(within(packet).getByText(/1 check\(s\) are excluded/)).toBeInTheDocument();
    expect(within(packet).getByText('The requisition changed after this application was made.')).toBeInTheDocument();
  });

  it('US-32.2 shows the empty state when the requisition has no applications', async () => {
    mockReads({ requisition_id: 'req-1', requisition_revision: 3, data: [], has_more: false, next_after: null });
    renderPage();
    await chooseRequisition();
    expect(await screen.findByTestId('recruitment-empty')).toHaveTextContent('No applications for this requisition.');
  });

  it('US-32.2 shows a denied state for a conflicted reviewer with the correlation id', async () => {
    mockReads({
      response: {
        status: 403,
        data: { error: { code: 'RECRUITMENT.REQUISITION.ACTOR_CONFLICTED', message: 'A conflicted reviewer cannot open this inbox' } },
        headers: { 'x-request-id': 'corr-42' },
      },
    });
    renderPage();
    await chooseRequisition();
    expect(await screen.findByTestId('recruitment-error-denied')).toBeInTheDocument();
    expect(screen.getByText('corr-42')).toBeInTheDocument();
  });

  it('US-32.2 shows that recruitment needs a connection when offline', async () => {
    mockReads({ requisition_id: 'req-1', requisition_revision: 3, data: [ITEM], has_more: false, next_after: null });
    const onLine = vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
    renderPage();
    await chooseRequisition();
    await waitFor(() => expect(screen.getByTestId('recruitment-offline')).toBeInTheDocument());
    onLine.mockRestore();
  });
});
