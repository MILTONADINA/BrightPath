import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { AlumniJobsPanel } from './index';
import { LISTING, LISTING_2, POSTING_ID, POSTING_ID_2, QUEUE_ITEM, REPORT_ITEM, SCHOOL, apiError, UUID_RE } from './jobs-test-fixtures';

// Row FR-001 (BP-BLUEPRINT-0720-001). Discovery is a moderated, keyset-paged
// capability. The staff moderation queue is loaded from the server
// (GET /alumni/jobs/moderation-queue) for the current leaf school; moderation
// records a decision with a reason under CAS, the poster cannot moderate their
// own posting (403 code surfaced) and a stale version (409) reloads the latest
// version. A disabled operation renders nothing; a denied queue is absent.

const { get, post, online } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), online: { value: true } }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'moderator-1' }, getCurrentOrganizationId: () => SCHOOL }),
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));
vi.mock('@/hooks/useTenantConfig', () => ({ useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' } }) }));

const QUEUE_URL = '/alumni/jobs/moderation-queue';
const REPORTS_URL = `/alumni/jobs/${POSTING_ID}/reports`;
const QUEUE_PARAMS = { organization_id: SCHOOL, limit: 25, state: 'PENDING' };

/** Routes GET by path; discovery stays empty unless a test queues a page. */
function routeGets(queue: unknown = { items: [QUEUE_ITEM], next_cursor: null }) {
  get.mockImplementation(async (url: string) => {
    if (url === QUEUE_URL) {
      if (queue instanceof Error) throw queue;
      return { data: queue };
    }
    if (url === REPORTS_URL) return { data: { items: [REPORT_ITEM], next_cursor: null } };
    return { data: { items: [], next_cursor: null } };
  });
}

async function openQueue() {
  render(<AlumniJobsPanel />);
  fireEvent.click(screen.getByRole('tab', { name: /moderation queue/i }));
}

const queueCalls = () => get.mock.calls.filter(([url]) => url === QUEUE_URL);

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

  it('FR-001 moderation queue loads from the server for the current school and records a decision under CAS', async () => {
    routeGets();
    await openQueue();
    const card = await screen.findByRole('article', { name: /junior data analyst at acme analytics/i });
    expect(get).toHaveBeenCalledWith(QUEUE_URL, { params: QUEUE_PARAMS });
    expect(within(card).getByText('Poster: verified')).toBeInTheDocument();
    expect(within(card).getByText(/employer link check: passed \(careers\.acme\.example\)/i)).toBeInTheDocument();
    expect(within(card).getByText(/audience: graduating classes 2018; 1 programme/i)).toBeInTheDocument();
    expect(within(card).getByText(/waiting for a decision/i)).toBeInTheDocument();
    expect(within(card).getByText('Abuse reports: 1.')).toBeInTheDocument();
    expect(screen.queryByText(/cannot be listed here yet/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/only postings drafted in this session/i)).not.toBeInTheDocument();

    post.mockResolvedValueOnce({ data: { posting_id: POSTING_ID, decision: 'APPROVED', version: 2 } });
    decide(/approve/i, 'Employer confirmed by the careers office');
    expect(await screen.findByText('Approved')).toBeInTheDocument();

    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe(`/alumni/jobs/${POSTING_ID}/moderation`);
    expect(body).toMatchObject({ decision: 'APPROVED', reason: 'Employer confirmed by the careers office', expected_version: 1 });
    expect(body.intent_id).toMatch(UUID_RE);
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('FR-001 moderation queue lists the abuse reports with the reporter pseudonymised', async () => {
    routeGets();
    await openQueue();
    const card = await screen.findByRole('article', { name: /junior data analyst/i });
    fireEvent.click(within(card).getByRole('button', { name: /show abuse reports/i }));
    expect(await within(card).findByText(REPORT_ITEM.reason)).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(REPORTS_URL, { params: { organization_id: SCHOOL, limit: 25 } });
    expect(within(card).getByText(new RegExp(`Reporter ${REPORT_ITEM.reporter_ref}`))).toBeInTheDocument();
  });

  it('FR-001 moderation queue surfaces the self-moderation refusal by its code and keeps the posting pending', async () => {
    routeGets();
    await openQueue();
    await screen.findByRole('article', { name: /junior data analyst/i });
    post.mockRejectedValueOnce(apiError('ALUMNI.JOB.SELF_MODERATION'));
    decide(/approve/i, 'Looks fine to me');
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/another moderator must make the decision/i);
    expect(alert).toHaveTextContent('ALUMNI.JOB.SELF_MODERATION');
    expect(screen.getByText(/waiting for a decision/i)).toBeInTheDocument();
  });

  it('FR-001 moderation queue hides the decision form on the moderator\'s own posting', async () => {
    routeGets({ items: [{ ...QUEUE_ITEM, is_own_posting: true }], next_cursor: null });
    await openQueue();
    const card = await screen.findByRole('article', { name: /junior data analyst/i });
    expect(within(card).getByText(/another moderator must make the decision/i)).toBeInTheDocument();
    expect(within(card).queryByRole('button', { name: /record decision/i })).not.toBeInTheDocument();
  });

  it('FR-001 moderation queue: a stale version shows the conflict state and reloads the latest version', async () => {
    routeGets();
    await openQueue();
    await screen.findByRole('article', { name: /junior data analyst/i });
    routeGets({ items: [{ ...QUEUE_ITEM, version: 2, title: 'Junior data analyst (edited)' }], next_cursor: null });
    post.mockRejectedValueOnce(apiError('ALUMNI.JOB.VERSION_CONFLICT'));
    decide(/reject/i, 'Destination unclear');
    expect(await screen.findByText(/latest version has been loaded/i)).toBeInTheDocument();
    expect(await screen.findByRole('article', { name: /junior data analyst \(edited\)/i })).toBeInTheDocument();
    expect(queueCalls()).toHaveLength(2);
    expect(screen.queryByText('Rejected')).not.toBeInTheDocument();

    post.mockResolvedValueOnce({ data: { posting_id: POSTING_ID, decision: 'REJECTED', version: 3 } });
    decide(/reject/i, 'Destination unclear');
    await screen.findByText('Rejected');
    expect(post.mock.calls[1][1]).toMatchObject({ expected_version: 2 });
  });

  it('FR-001 moderation queue pages with the keyset cursor', async () => {
    routeGets({ items: [QUEUE_ITEM], next_cursor: POSTING_ID });
    await openQueue();
    await screen.findByRole('article', { name: /junior data analyst/i });
    routeGets({ items: [{ ...QUEUE_ITEM, id: POSTING_ID_2, title: 'Field engineer' }], next_cursor: null });
    fireEvent.click(screen.getByRole('button', { name: /show more postings/i }));
    expect(await screen.findByRole('article', { name: /field engineer/i })).toBeInTheDocument();
    expect(get).toHaveBeenLastCalledWith(QUEUE_URL, { params: { ...QUEUE_PARAMS, cursor: POSTING_ID } });
  });

  it('FR-001 moderation queue: denied capability renders the queue absent, a disabled flag hides the panel', async () => {
    routeGets(apiError('ALUMNI.CAPABILITY.DENIED'));
    const first = render(<AlumniJobsPanel />);
    fireEvent.click(screen.getByRole('tab', { name: /moderation queue/i }));
    await waitFor(() => expect(queueCalls()).toHaveLength(1));
    await waitFor(() => expect(screen.queryByRole('heading', { name: /jobs moderation queue/i })).not.toBeInTheDocument());
    expect(screen.getAllByRole('tab').length).toBeGreaterThan(0);
    first.unmount();

    routeGets(apiError('RELEASE.OPERATION.DISABLED'));
    render(<AlumniJobsPanel />);
    fireEvent.click(screen.getByRole('tab', { name: /moderation queue/i }));
    await waitFor(() => expect(screen.queryAllByRole('tab')).toHaveLength(0));
  });

  it('FR-001 moderation queue shows a distinct error with retry, and the empty state', async () => {
    routeGets(apiError('INTERNAL_SERVER_ERROR'));
    await openQueue();
    expect(await screen.findByRole('alert')).toHaveTextContent(/something went wrong/i);
    routeGets({ items: [], next_cursor: null });
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(await screen.findByText(/no postings are waiting for a decision/i)).toBeInTheDocument();
  });

  it('FR-001 moderation queue is connected-only: offline makes no request', () => {
    online.value = false;
    routeGets();
    render(<AlumniJobsPanel />);
    fireEvent.click(screen.getByRole('tab', { name: /moderation queue/i }));
    expect(screen.getAllByText(/you are offline/i).length).toBeGreaterThan(0);
    expect(queueCalls()).toHaveLength(0);
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
  });
});
