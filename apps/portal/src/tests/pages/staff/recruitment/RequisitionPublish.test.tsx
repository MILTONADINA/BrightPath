import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// Spec: features/feature-32-recruitment.md US-32.1, Screen Requirements
// (requisition list/editor, completeness checklist, Publish disabled until
// complete) and API Requirements (Idempotency-Key + body intent_id; money as
// decimal strings with an ISO 4217 code).

const { get, post, patch } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn() }));

vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post, patch } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, getCurrentOrganizationId: () => 'school-a' }),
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

  it('US-32.1 supersedes a published version and says the earlier version is kept', async () => {
    const published = { ...DRAFT, status: 'published' };
    mockReads({ requisition_id: 'req-1', revision: 2, status: 'published', missing: [], complete: true }, [published]);
    post.mockResolvedValue({ data: { ...DRAFT, id: 'req-2', version_no: 2 } });
    renderPage();
    fireEvent.click(await screen.findByText('Mathematics teacher'));
    fireEvent.click(await screen.findByRole('button', { name: 'Supersede' }));
    expect(screen.getByText(/The published version is kept/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Create new version' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][0]).toBe('/recruitment/requisitions/req-1/supersede');
    expect(post.mock.calls[0][1]).toMatchObject({ compensation_min: '1200.00', currency: 'KES' });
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
