import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AlumniJobsPanel } from './index';
import { LISTING, POSTING_ID, SCHOOL, STAFF_ROW, apiError, UUID_RE } from './jobs-test-fixtures';

// Row FR-003 (BP-BLUEPRINT-0721-001). A posting binds title, company,
// description, an https destination, an audience and an expiry; the draft is
// one idempotent intent (Idempotency-Key equals the body intent_id, reused on
// an indeterminate retry); a refused destination is surfaced by code; and the
// posting is abuse-reportable.

const { get, post, org } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), org: { value: '' as string | null } }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'poster-1' }, getCurrentOrganizationId: () => org.value }),
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('@/hooks/useTenantConfig', () => ({ useTenantConfig: () => ({ locale: { timezone: 'Africa/Lagos' } }) }));

function openDraft() {
  render(<AlumniJobsPanel />);
  fireEvent.click(screen.getByRole('tab', { name: /draft a posting/i }));
}

function fill(overrides: Partial<Record<string, string>> = {}) {
  const v = {
    title: STAFF_ROW.title,
    company: STAFF_ROW.company,
    description: LISTING.description,
    destination: 'https://careers.acme.example/jobs/1',
    years: '2018, 2019',
    expires: '2099-01-31T12:00',
    ...overrides,
  };
  fireEvent.change(screen.getByLabelText(/job title/i), { target: { value: v.title } });
  fireEvent.change(screen.getByLabelText(/^company/i), { target: { value: v.company } });
  fireEvent.change(screen.getByLabelText(/description/i), { target: { value: v.description } });
  fireEvent.change(screen.getByLabelText(/employer site link/i), { target: { value: v.destination } });
  fireEvent.change(screen.getByLabelText(/graduation years/i), { target: { value: v.years } });
  fireEvent.change(screen.getByLabelText(/expires/i), { target: { value: v.expires } });
}

const save = () => fireEvent.click(screen.getByRole('button', { name: /save draft for moderation/i }));

describe('FR-003 posting binds the minimum fields and an abuse-reportable destination', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    org.value = SCHOOL;
    get.mockResolvedValue({ data: { items: [], next_cursor: null } });
  });

  it('posts title, company, description, destination, audience and expiry as one idempotent intent', async () => {
    openDraft();
    fill();
    post.mockResolvedValueOnce({ data: STAFF_ROW });
    save();
    await screen.findByText(/draft saved and sent for moderation/i);

    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe('/alumni/jobs');
    expect(body).toEqual({
      organization_id: SCHOOL,
      title: STAFF_ROW.title,
      company: STAFF_ROW.company,
      description: LISTING.description,
      destination_url: 'https://careers.acme.example/jobs/1',
      audience_graduation_years: [2018, 2019],
      audience_programme_ids: [],
      expires_at: new Date('2099-01-31T12:00').toISOString(),
      intent_id: expect.stringMatching(UUID_RE),
    });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('refuses to send a non-https destination, a past expiry or a missing audience', () => {
    openDraft();
    fill({ destination: 'http://careers.acme.example', expires: '2001-01-01T00:00', years: '' });
    save();
    expect(post).not.toHaveBeenCalled();
    expect(screen.getByText(/enter a secure https link/i)).toBeInTheDocument();
    expect(screen.getByText(/choose a date and time in the future/i)).toBeInTheDocument();
    expect(screen.getByText(/enter 1 to 20 graduation years/i)).toBeInTheDocument();
  });

  it('reuses the same intent when retrying after an indeterminate failure', async () => {
    openDraft();
    fill();
    post.mockRejectedValueOnce(new Error('Network Error'));
    save();
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not confirm/i);
    post.mockResolvedValueOnce({ data: STAFF_ROW });
    save();
    await screen.findByText(/draft saved and sent for moderation/i);
    expect(post.mock.calls[1][1].intent_id).toBe(post.mock.calls[0][1].intent_id);
  });

  it('surfaces a refused destination by its code and the server check result', async () => {
    openDraft();
    fill();
    post.mockRejectedValueOnce(apiError('ALUMNI.JOB.DESTINATION_INVALID', { reason: 'host_not_allowed' }));
    save();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/employer link was not accepted/i);
    expect(alert).toHaveTextContent('ALUMNI.JOB.DESTINATION_INVALID');
    expect(screen.getByText(/link check result: host_not_allowed/i)).toBeInTheDocument();
  });

  it('surfaces an unverified poster refusal by its code', async () => {
    openDraft();
    fill();
    post.mockRejectedValueOnce(apiError('ALUMNI.JOB.POSTER_UNVERIFIED'));
    save();
    expect(await screen.findByRole('alert')).toHaveTextContent(/not verified to post jobs/i);
  });

  it('disables drafting when no school is selected', () => {
    org.value = null;
    openDraft();
    expect(screen.getByText(/choose a school before drafting/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /save draft for moderation/i })).toBeDisabled();
  });

  it('lets a viewer report a posting with a reason as an idempotent intent', async () => {
    get.mockResolvedValueOnce({ data: { items: [LISTING], next_cursor: null } });
    render(<AlumniJobsPanel />);
    fireEvent.click(await screen.findByText(LISTING.title));
    fireEvent.click(screen.getByRole('button', { name: /report this posting/i }));
    fireEvent.change(screen.getByLabelText(/what is wrong with this posting/i), {
      target: { value: 'The link asks for bank details' },
    });
    post.mockResolvedValueOnce({ data: { report_id: 'r1', posting_id: POSTING_ID } });
    fireEvent.click(screen.getByRole('button', { name: /send report/i }));
    await screen.findByText(/a moderator will review this posting/i);
    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe(`/alumni/jobs/${POSTING_ID}/reports`);
    expect(body).toEqual({ reason: 'The link asks for bank details', intent_id: expect.stringMatching(UUID_RE) });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
  });
});
