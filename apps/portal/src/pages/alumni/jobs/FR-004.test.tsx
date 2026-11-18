import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AlumniJobsPanel } from './index';
import { LISTING, NOTICE, POSTING_ID, SCHOOL, apiError } from './jobs-test-fixtures';
import * as jobsApi from '@/lib/api/alumni-jobs';

// Row FR-004 (BP-BLUEPRINT-0721-001). BrightPath collects no CV or application
// data and claims no application status: no surface offers an upload, CV,
// application or status control, no request body carries such a key, and a
// hosted-application refusal is shown by its code without claiming anything.

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'viewer-1' }, getCurrentOrganizationId: () => SCHOOL }),
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('@/hooks/useTenantConfig', () => ({ useTenantConfig: () => ({ locale: { timezone: 'UTC' } }) }));

const FORBIDDEN_LABEL = /\b(cv|résumé|resume|cover letter|upload|attach|application status|applied|track(ing)? your application)\b/i;
const FORBIDDEN_KEYS = ['cv', 'resume', 'application', 'application_status', 'applicant', 'attachment', 'file'];

function assertNoApplicationControls(container: HTMLElement) {
  expect(container.querySelector('input[type="file"]')).toBeNull();
  for (const element of Array.from(container.ownerDocument.querySelectorAll('input, textarea, select, button, [role="tab"]'))) {
    const labelled = element.getAttribute('aria-label') ?? element.textContent ?? '';
    const id = element.getAttribute('id');
    const label = id ? container.ownerDocument.querySelector(`label[for="${id}"]`)?.textContent ?? '' : '';
    expect(`${labelled} ${label}`).not.toMatch(FORBIDDEN_LABEL);
  }
}

function assertBodiesCarryNoApplicationKeys() {
  for (const [, body] of post.mock.calls) {
    for (const key of FORBIDDEN_KEYS) expect(Object.keys(body ?? {})).not.toContain(key);
  }
}

describe('FR-004 no CV, application data or application status', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it('exposes no application, CV or status operation in the typed client', () => {
    const names = Object.keys(jobsApi);
    expect(names.filter((name) => /cv|resume|application|status|upload/i.test(name))).toEqual([]);
  });

  it('offers no upload, CV, application or status control on the list, detail, notice or forms', async () => {
    get.mockImplementation((url: string) =>
      Promise.resolve({ data: url.endsWith('/handoff-notice') ? NOTICE : { items: [LISTING], next_cursor: null } }),
    );
    const { container } = render(<AlumniJobsPanel />);
    fireEvent.click(await screen.findByText(LISTING.title));
    assertNoApplicationControls(container);
    expect(screen.queryByText(/status/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /apply \(opens external site\)/i }));
    await screen.findByRole('dialog');
    // The dialog states the boundary (it may name the CV it does not collect)
    // but offers no control to provide one.
    expect(document.querySelector('[role="dialog"] input, [role="dialog"] textarea')).toBeNull();

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole('tab', { name: /draft a posting/i }));
    assertNoApplicationControls(container);
    fireEvent.click(screen.getByRole('tab', { name: /moderation queue/i }));
    assertNoApplicationControls(container);
  });

  it('issues the hand-off with only an intent and never a CV or application payload', async () => {
    get.mockImplementation((url: string) =>
      Promise.resolve({ data: url.endsWith('/handoff-notice') ? NOTICE : { items: [LISTING], next_cursor: null } }),
    );
    post.mockResolvedValueOnce({
      data: { handoff_id: 'h1', token: 't', expires_at: '2099-01-01T00:00:00Z', notice_version: NOTICE.notice.version, destination_url: 'https://careers.acme.example/jobs/1', replayed: false },
    });
    render(<AlumniJobsPanel />);
    fireEvent.click(await screen.findByText(LISTING.title));
    fireEvent.click(screen.getByRole('button', { name: /apply \(opens external site\)/i }));
    fireEvent.click(await screen.findByRole('button', { name: /continue to the employer site/i }));
    await screen.findByText(/your link is ready/i);
    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0][0]).toBe(`/alumni/jobs/${POSTING_ID}/handoffs`);
    expect(Object.keys(post.mock.calls[0][1])).toEqual(['intent_id']);
    assertBodiesCarryNoApplicationKeys();
    expect(screen.queryByText(/application status|applied/i)).not.toBeInTheDocument();
  });

  it('shows the hosted-application refusal by its code without claiming an application', async () => {
    get.mockImplementation((url: string) =>
      Promise.resolve({ data: url.endsWith('/handoff-notice') ? NOTICE : { items: [LISTING], next_cursor: null } }),
    );
    post.mockRejectedValueOnce(apiError('ALUMNI.APPLICATION.UNSUPPORTED'));
    render(<AlumniJobsPanel />);
    fireEvent.click(await screen.findByText(LISTING.title));
    fireEvent.click(screen.getByRole('button', { name: /apply \(opens external site\)/i }));
    fireEvent.click(await screen.findByRole('button', { name: /continue to the employer site/i }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/does not collect cvs or applications/i);
    expect(alert).toHaveTextContent('ALUMNI.APPLICATION.UNSUPPORTED');
    expect(screen.queryByText(/your link is ready/i)).not.toBeInTheDocument();
  });
});
