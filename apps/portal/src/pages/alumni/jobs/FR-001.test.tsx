import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { AlumniJobsPanel } from './index';
import { LISTING, LISTING_2, POSTING_ID, SCHOOL, STAFF_ROW, apiError, UUID_RE } from './jobs-test-fixtures';

// Row FR-001 (BP-BLUEPRINT-0720-001). Discovery is a moderated, keyset-paged
// capability; moderation records a decision with a reason under CAS, the
// poster cannot moderate their own posting (403 code surfaced) and a stale
// version is the conflict state (409). A disabled operation renders nothing.

const { get, post, online } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), online: { value: true } }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'moderator-1' }, getCurrentOrganizationId: () => SCHOOL }),
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));
vi.mock('@/hooks/useTenantConfig', () => ({ useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' } }) }));

function fillDraft() {
  fireEvent.change(screen.getByLabelText(/job title/i), { target: { value: STAFF_ROW.title } });
  fireEvent.change(screen.getByLabelText(/^company/i), { target: { value: STAFF_ROW.company } });
  fireEvent.change(screen.getByLabelText(/description/i), { target: { value: LISTING.description } });
  fireEvent.change(screen.getByLabelText(/employer site link/i), { target: { value: 'https://careers.acme.example/jobs/1' } });
  fireEvent.change(screen.getByLabelText(/graduation years/i), { target: { value: '2018' } });
  fireEvent.change(screen.getByLabelText(/expires/i), { target: { value: '2099-01-31T12:00' } });
}

async function draftIntoQueue() {
  render(<AlumniJobsPanel />);
  fireEvent.click(screen.getByRole('tab', { name: /draft a posting/i }));
  fillDraft();
  post.mockResolvedValueOnce({ data: STAFF_ROW });
  fireEvent.click(screen.getByRole('button', { name: /save draft for moderation/i }));
  await screen.findByText(/draft saved and sent for moderation/i);
  fireEvent.click(screen.getByRole('tab', { name: /moderation queue/i }));
}

function decide(decision: RegExp, reason: string) {
  fireEvent.click(screen.getByRole('radio', { name: decision }));
  fireEvent.change(screen.getByLabelText(/reason for the decision/i), { target: { value: reason } });
  fireEvent.click(screen.getByRole('button', { name: /record decision/i }));
}

describe('FR-001 moderated job discovery and moderation', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    online.value = true;
    get.mockResolvedValue({ data: { items: [], next_cursor: null } });
  });

  it('reads the first keyset page with the default limit of 25 and pages with the cursor', async () => {
    get.mockResolvedValueOnce({ data: { items: [LISTING], next_cursor: POSTING_ID } });
    render(<AlumniJobsPanel />);
    expect(await screen.findByText(LISTING.title)).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/alumni/jobs', { params: { limit: 25 } });

    get.mockResolvedValueOnce({ data: { items: [LISTING_2], next_cursor: null } });
    fireEvent.click(screen.getByRole('button', { name: /show more jobs/i }));
    expect(await screen.findByText(LISTING_2.title)).toBeInTheDocument();
    expect(get).toHaveBeenLastCalledWith('/alumni/jobs', { params: { limit: 25, cursor: POSTING_ID } });
    expect(screen.queryByRole('button', { name: /show more jobs/i })).not.toBeInTheDocument();
  });

  it('renders nothing for discovery when the release profile does not admit the operation', async () => {
    get.mockRejectedValueOnce(apiError('RELEASE.OPERATION.DISABLED'));
    render(<AlumniJobsPanel />);
    await waitFor(() => expect(get).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByRole('heading', { name: /job postings/i })).not.toBeInTheDocument());
    // Every job operation shares the alumni.jobs.enabled flag: the whole panel is absent.
    expect(screen.queryAllByRole('tab')).toHaveLength(0);
    expect(screen.queryByRole('button', { name: /save draft/i })).not.toBeInTheDocument();
  });

  it('shows a distinct error state with retry when the list fails for another reason', async () => {
    get.mockRejectedValueOnce(apiError('INTERNAL_SERVER_ERROR'));
    render(<AlumniJobsPanel />);
    expect(await screen.findByRole('alert')).toHaveTextContent(/something went wrong/i);
    get.mockResolvedValueOnce({ data: { items: [LISTING], next_cursor: null } });
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(await screen.findByText(LISTING.title)).toBeInTheDocument();
  });

  it('shows poster verification, link check and audience preview, then records a decision with a reason under CAS', async () => {
    await draftIntoQueue();
    const card = screen.getByRole('article', { name: /junior data analyst at acme analytics/i });
    expect(within(card).getByText('Poster: verified')).toBeInTheDocument();
    expect(within(card).getByText('Employer link check: passed')).toBeInTheDocument();
    expect(within(card).getByText(/audience: graduating classes 2018/i)).toBeInTheDocument();
    expect(within(card).getByText(/waiting for a decision/i)).toBeInTheDocument();
    expect(within(card).getByText(/abuse reports/i)).toBeInTheDocument();

    post.mockResolvedValueOnce({ data: { posting_id: POSTING_ID, decision: 'APPROVED', version: 2 } });
    decide(/approve/i, 'Employer confirmed by the careers office');
    await within(card).findByText('Approved');

    const [url, body, config] = post.mock.calls[1];
    expect(url).toBe(`/alumni/jobs/${POSTING_ID}/moderation`);
    expect(body).toMatchObject({ decision: 'APPROVED', reason: 'Employer confirmed by the careers office', expected_version: 1 });
    expect(body.intent_id).toMatch(UUID_RE);
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('surfaces the self-moderation refusal by its code and keeps the posting pending', async () => {
    await draftIntoQueue();
    post.mockRejectedValueOnce(apiError('ALUMNI.JOB.SELF_MODERATION'));
    decide(/approve/i, 'Looks fine to me');
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/another moderator must make the decision/i);
    expect(alert).toHaveTextContent('ALUMNI.JOB.SELF_MODERATION');
    expect(screen.getByText(/waiting for a decision/i)).toBeInTheDocument();
  });

  it('shows the conflict state on a stale version and does not claim the decision', async () => {
    await draftIntoQueue();
    post.mockRejectedValueOnce(apiError('ALUMNI.JOB.VERSION_CONFLICT'));
    decide(/reject/i, 'Destination unclear');
    expect(await screen.findByText(/your decision was not saved/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /record decision/i })).not.toBeInTheDocument();
    expect(screen.queryByText('Rejected')).not.toBeInTheDocument();
  });

  it('shows the empty and offline (connected-only) queue states', () => {
    online.value = false;
    render(<AlumniJobsPanel />);
    fireEvent.click(screen.getByRole('tab', { name: /moderation queue/i }));
    expect(screen.getByText(/no postings are waiting for a decision/i)).toBeInTheDocument();
    expect(screen.getAllByText(/you are offline/i).length).toBeGreaterThan(0);
    expect(get).not.toHaveBeenCalled();
  });
});
