/**
 * US-04.8: Lead follow-up (staff side).
 * BP-LEAD-FOLLOWUP-AC-001, BP-BLUEPRINT-0191-R02-AC-001, BP-BLUEPRINT-0382-R02-AC-001.
 * Follow-up history shows failures truthfully; opt-out blocks contact;
 * OPTED_OUT and WRONG_RECIPIENT refusals are shown; purpose and channel are the
 * lead's own; one stable intent per attempt.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import LeadInbox from '@/pages/admissions/LeadInbox';
import { LEAD_ID, ORG, USER_ID, apiError, lostResponse, postCall, renderAt } from './admissions-test-utils';

const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...a: unknown[]) => mockGet(...a), post: (...a: unknown[]) => mockPost(...a) },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    getCurrentOrganizationId: () => '11111111-1111-4111-8111-111111111111',
    user: { id: '66666666-6666-4666-8666-666666666666' },
  }),
}));

const OWNER = '70707070-7070-4070-8070-707070707070';
const meta = { limit: 25, hasMore: false, nextCursor: null };
const lead = (overrides: Record<string, unknown> = {}) => ({
  id: LEAD_ID,
  purpose: 'DEMO_REQUEST',
  channel: 'PHONE',
  contact_name: 'Kwame Mensah',
  contact_value: '+233000000000',
  lead_state: 'PENDING_FOLLOW_UP',
  received_at: '2026-11-01T08:00:00.000Z',
  retention_expires_at: '2027-11-01T08:00:00.000Z',
  latest_disposition: null,
  ...overrides,
});
const attempt = (overrides: Record<string, unknown> = {}) => ({
  id: 'f1', purpose: 'DEMO_REQUEST', channel: 'PHONE', disposition: 'PROVIDER_TIMEOUT',
  delivery_failed: true, assigned_owner_id: OWNER, recorded_by: OWNER, created_at: '2026-11-02T08:00:00.000Z',
  ...overrides,
});

function routeGets(leads: unknown[], history: { data: unknown[]; opted_out: boolean }) {
  mockGet.mockImplementation((path: string) =>
    path === '/leads'
      ? Promise.resolve({ data: { data: leads, meta } })
      : Promise.resolve({ data: { ...history, meta } }),
  );
}

async function openLead(name = 'Kwame Mensah') {
  renderAt('/admissions/leads', '/admissions/leads', <LeadInbox />);
  fireEvent.click(await screen.findByRole('button', { name }));
}

describe('US-04.8 Lead follow-up screen', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
  });

  it('reads follow-up history for the lead, scoped to the school, and labels failures in text', async () => {
    routeGets([lead({ assigned_owner_id: OWNER })], { data: [attempt(), attempt({ id: 'f2', disposition: 'CONTACTED', delivery_failed: false })], opted_out: false });
    await openLead();
    const table = await screen.findByRole('table', { name: 'Follow-up history' });
    expect(within(table).getByText('Failed — did not reach the contact')).toBeInTheDocument();
    expect(within(table).getByText('Reached')).toBeInTheDocument();
    const call = mockGet.mock.calls.find(([p]) => p === `/leads/${LEAD_ID}/follow-ups`) as [string, { params: Record<string, unknown> }];
    expect(call[1].params.organization_id).toBe(ORG);
    expect(Number(call[1].params.limit)).toBeLessThanOrEqual(100);
  });

  it('shows the empty history state', async () => {
    routeGets([lead()], { data: [], opted_out: false });
    await openLead();
    expect(await screen.findByText('No follow-up has been recorded for this lead.')).toBeInTheDocument();
  });

  it('shows the opt-out flag from history and blocks further contact', async () => {
    routeGets([lead()], { data: [attempt({ disposition: 'OPT_OUT', delivery_failed: false })], opted_out: true });
    await openLead();
    await waitFor(() => expect(screen.getByTestId('admissions-lead-optout')).toHaveTextContent('Opted out: Yes'));
    expect(screen.getByRole('button', { name: 'Record follow-up' })).toBeDisabled();
  });

  it('records a follow-up with the lead purpose and channel and the assigned owner', async () => {
    routeGets([lead({ assigned_owner_id: OWNER })], { data: [], opted_out: false });
    mockPost.mockResolvedValueOnce({ data: { id: 'f9', disposition: 'NO_ANSWER', lead_state: 'PENDING_FOLLOW_UP' } });
    await openLead();
    fireEvent.click(await screen.findByRole('button', { name: 'Record follow-up' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByLabelText('No answer (failed)'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Record follow-up' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    const { path, body, headers } = postCall(mockPost);
    expect(path).toBe(`/leads/${LEAD_ID}/follow-ups`);
    expect(body).toMatchObject({
      organization_id: ORG, purpose: 'DEMO_REQUEST', channel: 'PHONE', disposition: 'NO_ANSWER', assigned_owner_id: OWNER,
    });
    expect(headers['Idempotency-Key']).toBe(body.intent_id);
    expect(await within(dialog).findByText(/Follow-up recorded: NO_ANSWER/)).toBeInTheDocument();
  });

  it('falls back to the signed-in user as owner only when the server names none', async () => {
    routeGets([lead()], { data: [], opted_out: false });
    mockPost.mockResolvedValueOnce({ data: { id: 'f9', disposition: 'CONTACTED', lead_state: 'PENDING_FOLLOW_UP' } });
    await openLead();
    fireEvent.click(await screen.findByRole('button', { name: 'Record follow-up' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByLabelText('Contacted'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Record follow-up' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    expect(postCall(mockPost).body.assigned_owner_id).toBe(USER_ID);
  });

  it.each([
    ['ADMISSIONS.LEAD.OPTED_OUT', 'This contact opted out. No further contact may be recorded.'],
    ['ADMISSIONS.LEAD.WRONG_RECIPIENT', 'This lead reached the wrong recipient. No further contact may be recorded.'],
  ])('shows the %s refusal', async (code, message) => {
    routeGets([lead()], { data: [], opted_out: false });
    mockPost.mockRejectedValueOnce(apiError(422, code));
    await openLead();
    fireEvent.click(await screen.findByRole('button', { name: 'Record follow-up' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByLabelText('Contacted'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Record follow-up' }));
    expect(await within(dialog).findByText(message)).toBeInTheDocument();
  });

  it('keeps a lost follow-up unconfirmed and retries it with the same intent', async () => {
    routeGets([lead()], { data: [], opted_out: false });
    mockPost.mockRejectedValueOnce(lostResponse()).mockResolvedValueOnce({ data: { id: 'f9', disposition: 'CONTACTED', lead_state: 'PENDING_FOLLOW_UP' } });
    await openLead();
    fireEvent.click(await screen.findByRole('button', { name: 'Record follow-up' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByLabelText('Contacted'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Record follow-up' }));
    expect(await within(dialog).findByText(/Not confirmed/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByLabelText('No answer (failed)'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Record follow-up' }));
    expect(await within(dialog).findByText(/Retry or discard the unconfirmed request/)).toBeInTheDocument();
    expect(mockPost).toHaveBeenCalledTimes(1);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Retry the same request' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
    expect(postCall(mockPost, 1).body).toEqual(postCall(mockPost, 0).body);
  });

  it('shows a truthful error with retry when the history cannot be read', async () => {
    mockGet.mockImplementation((path: string) =>
      path === '/leads'
        ? Promise.resolve({ data: { data: [lead()], meta } })
        : Promise.reject(apiError(500, 'INTERNAL_ERROR')),
    );
    await openLead();
    expect(await screen.findByText(/couldn't load this page/i)).toBeInTheDocument();
  });
});
