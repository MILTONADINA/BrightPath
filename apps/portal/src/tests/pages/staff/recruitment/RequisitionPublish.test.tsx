import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// Spec: features/feature-32-recruitment.md US-32.1, Screen Requirements
// (requisition list/editor, completeness checklist, Publish disabled until
// complete) and API Requirements (Idempotency-Key + body intent_id; money as
// decimal strings with an ISO 4217 code).

const { get, post, patch, school } = vi.hoisted(() => ({
  get: vi.fn(), post: vi.fn(), patch: vi.fn(), school: { id: 'school-a' },
}));

vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post, patch } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, getCurrentOrganizationId: () => school.id }),
}));

import RequisitionPublish from '@/pages/staff/recruitment/RequisitionPublish';

const DRAFT = {
  id: 'req-1', organization_id: 'school-a', requisition_key: 'key-1', version_no: 1, revision: 2,
  status: 'draft', purpose: 'Mathematics teacher', essential_criteria: ['BEd'], location: 'Nairobi',
  terms_ref: 'terms-1', compensation_min: '1200.00', compensation_max: '1500.00', currency: 'KES',
  reviewer_ids: ['r1'], conflict_declarations: [], outreach_channels: ['notice-board'],
  missing: [], checklist_complete: true, published_at: null,
};

function mockReads(checklist: Record<string, unknown>, rows: unknown[] = [DRAFT]) {
  get.mockImplementation((url: string) => {
    if (url === '/recruitment/requisitions') return Promise.resolve({ data: { data: rows, has_more: false, next_after: null } });
    if (url.endsWith('/checklist')) return Promise.resolve({ data: checklist });
    return Promise.reject(new Error(`unexpected GET ${url}`));
  });
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ThemeProvider theme={lightTheme}><MemoryRouter><RequisitionPublish /></MemoryRouter></ThemeProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  get.mockReset();
  post.mockReset();
  patch.mockReset();
  school.id = 'school-a';
});

describe('US-32.1 RequisitionPublish', () => {
  it('US-32.1 shows the version list with compensation as a decimal string range and its currency', async () => {
    mockReads({ requisition_id: 'req-1', revision: 2, status: 'draft', missing: [], complete: true });
    renderPage();
    expect(await screen.findByText('Mathematics teacher')).toBeInTheDocument();
    expect(screen.getByText('KES 1200.00 – 1500.00')).toBeInTheDocument();
  });

  it('US-32.1 keeps Publish disabled while the backend checklist names a missing part', async () => {
    mockReads({ requisition_id: 'req-1', revision: 2, status: 'draft', missing: ['compensation_range'], complete: false });
    renderPage();
    fireEvent.click(await screen.findByText('Mathematics teacher'));
    expect(await screen.findByText('Missing: Compensation range')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Publish this version' })).toBeDisabled();
  });

  it('US-32.1 keeps one publication intent for the record through step-up, a lost answer and a school switch', async () => {
    const other = { ...DRAFT, id: 'req-2', purpose: 'Science teacher' };
    mockReads({ requisition_id: 'req-1', revision: 2, status: 'draft', missing: [], complete: true }, [DRAFT, other]);
    post
      .mockRejectedValueOnce({ response: { status: 403, data: { error: { code: 'AUTH.MFA.REQUIRED', message: 'Confirm it is you' } }, headers: {} } })
      .mockRejectedValue(new Error('Network Error'));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const tree = () => (
      <QueryClientProvider client={client}>
        <ThemeProvider theme={lightTheme}><MemoryRouter><RequisitionPublish /></MemoryRouter></ThemeProvider>
      </QueryClientProvider>
    );
    const view = render(tree());
    const publishRow = async (name: string, calls: number) => {
      fireEvent.click(await screen.findByRole('button', { name }));
      const publish = await screen.findByRole('button', { name: 'Publish this version' });
      await waitFor(() => expect(publish).toBeEnabled());
      fireEvent.click(publish);
      await waitFor(() => expect(post).toHaveBeenCalledTimes(calls));
      await waitFor(() => expect(publish).toBeEnabled());
    };
    await publishRow('Mathematics teacher', 1);
    await publishRow('Mathematics teacher', 2);
    school.id = 'school-b';
    view.rerender(tree());
    await publishRow('Science teacher', 3);
    school.id = 'school-a';
    view.rerender(tree());
    await publishRow('Mathematics teacher', 4);
    const keys = post.mock.calls.map((call) => call[2].headers['Idempotency-Key']);
    expect(keys[1]).toBe(keys[0]);
    expect(keys[3]).toBe(keys[0]);
    expect(keys[2]).not.toBe(keys[0]);
  });

  it('US-32.1 publishes the exact checked revision with one Idempotency-Key equal to the body intent_id', async () => {
    mockReads({ requisition_id: 'req-1', revision: 2, status: 'draft', missing: [], complete: true });
    post.mockResolvedValue({ data: { ...DRAFT, status: 'published' } });
    renderPage();
    fireEvent.click(await screen.findByText('Mathematics teacher'));
    const publish = await screen.findByRole('button', { name: 'Publish this version' });
    await waitFor(() => expect(publish).toBeEnabled());
    fireEvent.click(publish);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe('/recruitment/requisitions/req-1/publish');
    expect(body).toMatchObject({ reviewed_revision: 2 });
    expect(typeof body.intent_id).toBe('string');
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('US-32.1 reuses the same intent when the publish response is lost and the actor retries', async () => {
    mockReads({ requisition_id: 'req-1', revision: 2, status: 'draft', missing: [], complete: true });
    post.mockRejectedValueOnce(new Error('Network Error')).mockResolvedValueOnce({ data: { ...DRAFT, status: 'published' } });
    renderPage();
    fireEvent.click(await screen.findByText('Mathematics teacher'));
    const publish = await screen.findByRole('button', { name: 'Publish this version' });
    await waitFor(() => expect(publish).toBeEnabled());
    fireEvent.click(publish);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Publish this version' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Publish this version' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1][1].intent_id).toBe(post.mock.calls[0][1].intent_id);
  });

  it('US-32.1 refuses to send a compensation amount that is not an exact decimal string', async () => {
    mockReads({ requisition_id: 'req-1', revision: 2, status: 'draft', missing: [], complete: true }, []);
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'New requisition' }));
    fireEvent.change(screen.getByLabelText('Compensation minimum'), { target: { value: '12,00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(await screen.findByText('Enter an amount such as 1200.00')).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  // PROVISIONAL (b0101): superseding publishes its author's own content, so no one is offered it.
  it('US-32.1 offers no one-person supersession of a published version', async () => {
    const published = { ...DRAFT, status: 'published' };
    mockReads({ requisition_id: 'req-1', revision: 2, status: 'published', missing: [], complete: true }, [published]);
    renderPage();
    fireEvent.click(await screen.findByText('Mathematics teacher'));
    await screen.findByRole('button', { name: 'Publish this version' });
    expect(screen.queryByRole('button', { name: 'Supersede' })).not.toBeInTheDocument();
  });

  it('US-32.1 picks reviewers by name and sends their ids', async () => {
    mockReads({ requisition_id: 'req-1', revision: 2, status: 'draft', missing: [], complete: true }, []);
    const reads = get.getMockImplementation()!;
    get.mockImplementation((url: string, config?: unknown) =>
      url === '/recruitment/staff-candidates'
        ? Promise.resolve({ data: { data: [{ id: 'staff-2', name: 'Bo Other' }], next_after: null } })
        : reads(url, config));
    post.mockResolvedValue({ data: DRAFT });
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'New requisition' }));
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Reviewers' }));
    fireEvent.click(await screen.findByRole('option', { name: 'Bo Other' }));
    fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][1]).toMatchObject({ reviewer_ids: ['staff-2'], organization_id: 'school-a' });
  });

  it('US-32.1 shows a denied state with the correlation id when the capability is not granted', async () => {
    get.mockRejectedValue({
      response: { status: 403, data: { error: { code: 'FORBIDDEN', message: 'Recruitment capability is not granted' } }, headers: { 'x-request-id': 'req-abc' } },
    });
    renderPage();
    expect(await screen.findByTestId('recruitment-error-denied')).toBeInTheDocument();
    expect(screen.getByText('req-abc')).toBeInTheDocument();
  });
});

// D4 journey anchors (features/anchors/BPA-RECRUITMENT.json, PRODUCT-D4 VITEST
// rows). The case names below are the contract strings and must stay verbatim.
describe('D4 journey anchors: RequisitionPublish', () => {
  const COMPLETE = { requisition_id: 'req-1', revision: 2, status: 'draft', missing: [], complete: true };
  const refusal = (status: number, code: string, correlationId: string) => ({
    response: { status, data: { error: { code, message: `refused: ${code}` } }, headers: { 'x-request-id': correlationId } },
  });

  async function openPublish() {
    fireEvent.click(await screen.findByText('Mathematics teacher'));
    const button = await screen.findByRole('button', { name: 'Publish this version' });
    await waitFor(() => expect(button).toBeEnabled());
    return button;
  }

  it('journey: BP-RECRUITMENT-CRITERIA-AC-001: Publish a requisition only when versioned job purpose, essential criteria, location/terms', async () => {
    // 1. The backend checklist names every missing part; Publish stays disabled and nothing is sent.
    mockReads({
      requisition_id: 'req-1', revision: 2, status: 'draft', complete: false,
      missing: ['purpose', 'essential_criteria', 'location', 'terms_ref', 'compensation_range', 'reviewer_ids', 'conflict_declarations', 'outreach_channels'],
    });
    const first = renderPage();
    fireEvent.click(await screen.findByText('Mathematics teacher'));
    for (const label of ['Job purpose', 'Essential criteria', 'Location', 'Employment terms', 'Compensation range', 'Reviewers', 'Conflict declarations', 'Approved outreach']) {
      expect(await screen.findByText(`Missing: ${label}`)).toBeInTheDocument();
    }
    expect(screen.getByRole('button', { name: 'Publish this version' })).toBeDisabled();
    expect(post).not.toHaveBeenCalled();
    first.unmount();

    // 2. A checklist loaded for an earlier revision is stale: the edit invalidates it and Publish stays disabled.
    mockReads({ requisition_id: 'req-1', revision: 1, status: 'draft', missing: [], complete: true });
    const second = renderPage();
    fireEvent.click(await screen.findByText('Mathematics teacher'));
    expect(await screen.findByText(/The draft changed since this checklist was loaded/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Publish this version' })).toBeDisabled();
    expect(post).not.toHaveBeenCalled();
    second.unmount();

    // 3. The backend still refuses: 422 incomplete and 409 stale render their typed code and correlation id.
    mockReads(COMPLETE);
    post
      .mockRejectedValueOnce(refusal(422, 'RECRUITMENT.REQUISITION.INCOMPLETE', 'corr-422'))
      .mockRejectedValueOnce(refusal(409, 'RECRUITMENT.REQUISITION.STALE_DRAFT', 'corr-409'));
    renderPage();
    const publish = await openPublish();
    fireEvent.click(publish);
    expect(await screen.findByText('Code: RECRUITMENT.REQUISITION.INCOMPLETE')).toBeInTheDocument();
    expect(screen.getByText('corr-422')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Publish this version' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Publish this version' }));
    expect(await screen.findByText('Code: RECRUITMENT.REQUISITION.STALE_DRAFT')).toBeInTheDocument();
    expect(screen.getByText('corr-409')).toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(2);
    // A definite refusal settles the intent, so the next attempt is a new intent.
    expect(post.mock.calls[1][1].intent_id).not.toBe(post.mock.calls[0][1].intent_id);
  });

  it('journey: BP-RECRUITMENT-CRITERIA-AC-002: Given a complete approved requisition draft, the authorized actor publishes exactly that version', async () => {
    mockReads(COMPLETE);
    post
      .mockRejectedValueOnce(new Error('Network Error'))
      .mockResolvedValueOnce({ data: { ...DRAFT, status: 'published', published_at: '2026-11-12T00:00:00Z' } });
    renderPage();
    fireEvent.click(await openPublish());
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));

    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe('/recruitment/requisitions/req-1/publish');
    // Exactly the reviewed version: the body carries only the revision and the intent, no content.
    expect(Object.keys(body).sort()).toEqual(['intent_id', 'reviewed_revision']);
    expect(body.reviewed_revision).toBe(2);
    expect(typeof body.intent_id).toBe('string');
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);

    // The acknowledgement was lost: the retry replays the same intent for the same revision.
    await waitFor(() => expect(screen.getByRole('button', { name: 'Publish this version' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Publish this version' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    const [retryUrl, retryBody, retryConfig] = post.mock.calls[1];
    expect(retryUrl).toBe(url);
    expect(retryBody).toEqual(body);
    expect(retryConfig.headers['Idempotency-Key']).toBe(body.intent_id);

    // Publishing edits nothing and triggers no other recruitment mutation (no supersede, outreach or decision).
    expect(patch).not.toHaveBeenCalled();
    expect(post.mock.calls.every(([path]) => path === '/recruitment/requisitions/req-1/publish')).toBe(true);
  });
});
