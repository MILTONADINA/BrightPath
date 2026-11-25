import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { AlumniJobsPanel } from './index';
import { HANDOFF_NOTICE_COPY } from './HandoffNoticeDialog';
import { LISTING, NOTICE, POSTING_ID, QUEUE_PAGE, REPORTS_PAGE, SCHOOL, apiError, UUID_RE } from './jobs-test-fixtures';

// US-47.2 (AC BP-BLUEPRINT-0721-AC-001): Apply through a reviewed external
// hand-off. Apply opens a focus-trapped, keyboard-dismissible notice naming
// the external identity, data and employer-access boundary; reading it issues
// nothing; only an explicit confirm issues the single-use token; the page
// never redirects by itself and no CV intake or application status exists.

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'viewer-1' }, getCurrentOrganizationId: () => SCHOOL }),
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('@/hooks/useTenantConfig', () => ({ useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' } }) }));

const ISSUED = {
  handoff_id: 'h1',
  token: 'single-use-token',
  expires_at: '2099-01-01T00:02:00.000Z',
  notice_version: NOTICE.notice.version,
  destination_url: 'https://careers.acme.example/jobs/1',
  replayed: false,
};

async function openNotice() {
  // Each read answers with its own DTO page: a discovery listing is not a
  // moderation-queue item (its `destination` is required).
  get.mockImplementation((url: string) => {
    if (url.endsWith('/handoff-notice')) return Promise.resolve({ data: NOTICE });
    if (url === '/alumni/jobs/moderation-queue') return Promise.resolve({ data: QUEUE_PAGE });
    if (url.endsWith('/reports')) return Promise.resolve({ data: REPORTS_PAGE });
    return Promise.resolve({ data: { items: [LISTING], next_cursor: null } });
  });
  render(<AlumniJobsPanel />);
  fireEvent.click(await screen.findByText(LISTING.title));
  const apply = screen.getByRole('button', { name: /apply \(opens external site\)/i });
  apply.focus();
  fireEvent.click(apply);
  const dialog = await screen.findByRole('dialog');
  await within(dialog).findByText(NOTICE.notice.text);
  return { dialog, apply };
}

describe('US-47.2 Apply opens a reviewed external notice and collects nothing', () => {
  const openSpy = vi.fn();
  const originalOpen = window.open;

  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    openSpy.mockReset();
    window.open = openSpy as unknown as typeof window.open;
  });

  afterEach(() => {
    window.open = originalOpen;
  });

  it('shows the reviewed notice naming the destination, identity, data and employer-access boundaries without issuing anything', async () => {
    const { dialog } = await openNotice();
    expect(NOTICE.notice.text).toBe(HANDOFF_NOTICE_COPY);
    expect(get).toHaveBeenCalledWith(`/alumni/jobs/${POSTING_ID}/handoff-notice`);
    expect(within(dialog).getByText(/destination: acme analytics at careers\.acme\.example/i)).toBeInTheDocument();
    expect(within(dialog).getByText(NOTICE.notice.external_identity_boundary)).toBeInTheDocument();
    expect(within(dialog).getByText(NOTICE.notice.data_boundary)).toBeInTheDocument();
    expect(within(dialog).getByText(NOTICE.notice.employer_access_boundary)).toBeInTheDocument();
    expect(dialog).toHaveAttribute('aria-labelledby', 'alumni-handoff-title');
    expect(post).not.toHaveBeenCalled();
  });

  it('traps focus inside the notice, closes on Escape and restores focus without issuing a token', async () => {
    const { dialog, apply } = await openNotice();
    // MUI's focus trap focuses the dialog container that wraps role="dialog".
    const modalRoot = dialog.closest('.MuiDialog-root') as HTMLElement;
    await waitFor(() => expect(modalRoot.contains(document.activeElement)).toBe(true));
    expect(document.activeElement).not.toBe(apply);
    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(document.activeElement).toBe(apply));
    expect(post).not.toHaveBeenCalled();
  });

  it('issues the hand-off only on an explicit confirm and never redirects by itself', async () => {
    const { dialog } = await openNotice();
    const before = window.location.href;
    post.mockResolvedValueOnce({ data: ISSUED });
    fireEvent.click(within(dialog).getByRole('button', { name: /continue to the employer site/i }));
    const link = await within(dialog).findByRole('link', { name: /open the employer site \(opens external site\)/i });

    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe(`/alumni/jobs/${POSTING_ID}/handoffs`);
    expect(body).toEqual({ intent_id: expect.stringMatching(UUID_RE) });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);

    expect(link).toHaveAttribute('href', ISSUED.destination_url);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(openSpy).not.toHaveBeenCalled();
    expect(window.location.href).toBe(before);
    expect(within(dialog).queryByText(/status/i)).not.toBeInTheDocument();
    expect(dialog.querySelector('input[type="file"]')).toBeNull();
  });

  it('asks for a new link with a fresh intent when the server replays without a token', async () => {
    const { dialog } = await openNotice();
    post.mockResolvedValueOnce({ data: { ...ISSUED, token: null, destination_url: undefined, replayed: true } });
    fireEvent.click(within(dialog).getByRole('button', { name: /continue to the employer site/i }));
    expect(await within(dialog).findByText(/already issued and cannot be shown again/i)).toBeInTheDocument();
    expect(within(dialog).queryByRole('link')).not.toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: /ask again/i }));
    post.mockResolvedValueOnce({ data: ISSUED });
    fireEvent.click(within(dialog).getByRole('button', { name: /continue to the employer site/i }));
    await within(dialog).findByRole('link', { name: /open the employer site/i });
    expect(post.mock.calls[1][1].intent_id).not.toBe(post.mock.calls[0][1].intent_id);
  });

  it('blocks the hand-off when the destination fails re-validation and shows the code', async () => {
    const { dialog } = await openNotice();
    post.mockRejectedValueOnce(apiError('ALUMNI.JOB.DESTINATION_INVALID', { reason: 'redirected_host' }));
    fireEvent.click(within(dialog).getByRole('button', { name: /continue to the employer site/i }));
    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent('ALUMNI.JOB.DESTINATION_INVALID');
    expect(within(dialog).queryByRole('link')).not.toBeInTheDocument();
  });
});
