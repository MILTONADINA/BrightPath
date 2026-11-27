/**
 * FR-005 (BP-BLUEPRINT-0722-001), US-47.3: the newsletter composer allows only
 * approved institutional, event and achievement blocks, shows a frequency
 * indicator, and keeps compose and approve as separate idempotent actions.
 * Errors are discriminated by code.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u-staff' }, getCurrentOrganizationId: () => 'org-1' }),
}));

import { AlumniNewsletterTab } from '@/pages/alumni/community';

const DRAFT_ID = '11111111-1111-4111-8111-111111111111';

function apiError(status: number, code: string, details?: Record<string, unknown>) {
  return Object.assign(new Error(code), {
    response: { status, data: { success: false, data: null, error: { code, message: code, ...(details ? { details } : {}) } } },
  });
}

function wrap(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

function fillDraft() {
  fireEvent.change(screen.getByLabelText(/^Title/), { target: { value: 'Term two news' } });
  fireEvent.click(screen.getByRole('button', { name: 'Institution update' }));
  fireEvent.change(screen.getByLabelText(/1\. Institution update/), { target: { value: 'New library wing opened.' } });
}

describe('FR-005 newsletter composer and approver', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
  });

  it('offers only the approved content blocks and shows a frequency indicator', () => {
    wrap(<AlumniNewsletterTab />);
    const group = screen.getByLabelText('Add an approved content block');
    const kinds = within(group).getAllByRole('button').map((b) => b.textContent);
    expect(kinds).toEqual(['Institution update', 'Event', 'Achievement']);
    expect(screen.queryByText(/fundrais/i)).toBeNull();
    expect(screen.queryByText(/urgent/i)).toBeNull();
    expect(screen.getByTestId('newsletter-frequency-indicator').textContent).toMatch(/never more often than each one chose/);
  });

  it('cannot save a draft without a title and at least one non-empty block', () => {
    wrap(<AlumniNewsletterTab />);
    const save = screen.getByRole('button', { name: 'Save draft' });
    expect(save).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/^Title/), { target: { value: 'Term two news' } });
    expect(save).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Event' }));
    expect(save).toBeDisabled();
  });

  it('composes with one intent in header and body, and never approves on compose', async () => {
    api.post.mockResolvedValueOnce({ data: { id: DRAFT_ID, status: 'DRAFT', version: 1 } });
    wrap(<AlumniNewsletterTab />);
    fillDraft();
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const [path, body, config] = api.post.mock.calls[0];
    expect(path).toBe('/alumni/newsletters');
    expect(body).toMatchObject({
      organization_id: 'org-1',
      title: 'Term two news',
      items: [{ kind: 'INSTITUTION_UPDATE', body: 'New library wing opened.' }],
    });
    expect(body.intent_id).toMatch(/^[0-9a-f-]{36}$/);
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(await screen.findByTestId('newsletter-compose-status')).toHaveTextContent(/separate approval/);
    expect(api.post.mock.calls.some(([p]) => String(p).includes('/approve'))).toBe(false);
  });

  it('approves as a separate act at the composed version and reports the queued count', async () => {
    api.post
      .mockResolvedValueOnce({ data: { id: DRAFT_ID, status: 'DRAFT', version: 1 } })
      .mockResolvedValueOnce({ data: { id: DRAFT_ID, status: 'APPROVED', version: 2, queued: 3 } });
    wrap(<AlumniNewsletterTab />);
    fillDraft();
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    const draft = await screen.findByTestId('newsletter-draft');
    fireEvent.click(within(draft).getByRole('button', { name: 'Approve and queue' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    const [path, body, config] = api.post.mock.calls[1];
    expect(path).toBe(`/alumni/newsletters/${DRAFT_ID}/approve`);
    expect(body).toMatchObject({ expected_version: 1 });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(body.intent_id).not.toBe(api.post.mock.calls[0][1].intent_id);
    expect(await screen.findByText(/Queued for 3 subscribed alumni/)).toBeInTheDocument();
  });

  it('discriminates approve errors by code, not status', async () => {
    api.post
      .mockResolvedValueOnce({ data: { id: DRAFT_ID, status: 'DRAFT', version: 1 } })
      .mockRejectedValueOnce(apiError(409, 'ALUMNI.NEWSLETTER.VERSION_CONFLICT'))
      .mockRejectedValueOnce(apiError(403, 'ALUMNI.CAPABILITY.DENIED'));
    wrap(<AlumniNewsletterTab />);
    fillDraft();
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    const draft = await screen.findByTestId('newsletter-draft');
    fireEvent.click(within(draft).getByRole('button', { name: 'Approve and queue' }));
    expect(await within(draft).findByText(/Reload it before approving/)).toBeInTheDocument();
    fireEvent.click(within(draft).getByRole('button', { name: 'Approve and queue' }));
    expect(await within(draft).findByText(/do not have permission/)).toBeInTheDocument();
  });

  it('shows the disabled-operation message when the profile does not admit compose', async () => {
    api.post.mockRejectedValueOnce(apiError(404, 'RELEASE.OPERATION.DISABLED'));
    wrap(<AlumniNewsletterTab />);
    fillDraft();
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(await screen.findByTestId('newsletter-compose-status')).toHaveTextContent(/not switched on/);
    expect(screen.queryByTestId('newsletter-draft')).toBeNull();
  });
});
