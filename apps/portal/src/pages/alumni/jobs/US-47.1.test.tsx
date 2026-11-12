import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { AlumniJobsPanel } from './index';
import { CLAIM_WORDS, LISTING, POSTING_ID, QUEUE_ITEM, SCHOOL, apiError } from './jobs-test-fixtures';

// US-47.1 (AC BP-BLUEPRINT-0720-AC-001): Discover moderated jobs without a
// hiring promise. The portal shows only what the server's audience-scoped
// query returns (unverified and expired postings never arrive), the
// graduation-year filter only narrows the request, no result asserts
// qualification, safety or a hiring outcome, and an out-of-audience direct
// read is a not-found that withdraws Apply.

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'viewer-2018' }, getCurrentOrganizationId: () => SCHOOL }),
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('@/hooks/useTenantConfig', () => ({ useTenantConfig: () => ({ locale: { timezone: 'Africa/Accra' } }) }));

describe('US-47.1 Unverified or expired postings never surface and filters assert nothing', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it('Given a moderated 2018 posting, When the viewer filters by graduation year, Then only the server result shows and nothing claims an outcome', async () => {
    // The server already excludes the unverified and the expired posting.
    get.mockResolvedValueOnce({ data: { items: [LISTING], next_cursor: null } });
    const { container } = render(<AlumniJobsPanel />);
    expect(await screen.findByText(LISTING.title)).toBeInTheDocument();

    get.mockResolvedValueOnce({ data: { items: [LISTING], next_cursor: null } });
    fireEvent.change(screen.getByLabelText(/graduation year/i), { target: { value: '2018' } });
    fireEvent.click(screen.getByRole('button', { name: /filter list/i }));
    await waitFor(() =>
      expect(get).toHaveBeenLastCalledWith('/alumni/jobs', { params: { limit: 25, graduation_year: 2018 } }),
    );
    expect(await screen.findByText(LISTING.title)).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(container.textContent ?? '').not.toMatch(CLAIM_WORDS);

    fireEvent.click(screen.getByText(LISTING.title));
    expect(await screen.findByText(LISTING.disclaimer)).toBeInTheDocument();
    expect(container.textContent ?? '').not.toMatch(CLAIM_WORDS);
  });

  it('shows the empty state when no posting is visible to this viewer', async () => {
    get.mockResolvedValueOnce({ data: { items: [], next_cursor: null } });
    render(<AlumniJobsPanel />);
    expect(await screen.findByText(/no job postings to show/i)).toBeInTheDocument();
  });

  it('rejects a malformed year locally and sends no widened request', async () => {
    get.mockResolvedValueOnce({ data: { items: [], next_cursor: null } });
    render(<AlumniJobsPanel />);
    await screen.findByText(/no job postings to show/i);
    fireEvent.change(screen.getByLabelText(/graduation year/i), { target: { value: '18' } });
    expect(screen.getByText(/enter a four-digit year/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /filter list/i })).toBeDisabled();
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('When a viewer outside the audience opens the posting, Then the not-found withdraws Apply', async () => {
    get.mockResolvedValueOnce({ data: { items: [LISTING], next_cursor: null } });
    get.mockRejectedValueOnce(apiError('ALUMNI.JOB.NOT_FOUND'));
    render(<AlumniJobsPanel />);
    fireEvent.click(await screen.findByText(LISTING.title));
    fireEvent.click(screen.getByRole('button', { name: /apply \(opens external site\)/i }));
    expect(await screen.findByText(/this posting is no longer available\./i)).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.queryByRole('button', { name: /apply \(opens external site\)/i })).not.toBeInTheDocument();
    expect(screen.getByText(/apply has been removed/i)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('shows unsolicited-contact and capability refusals by code, never as a silent success', async () => {
    get.mockResolvedValueOnce({ data: { items: [LISTING], next_cursor: null } });
    render(<AlumniJobsPanel />);
    fireEvent.click(await screen.findByText(LISTING.title));
    fireEvent.click(screen.getByRole('button', { name: /report this posting/i }));
    fireEvent.change(screen.getByLabelText(/what is wrong with this posting/i), { target: { value: 'Recruiter messaged me' } });
    post.mockRejectedValueOnce(apiError('ALUMNI.JOB.UNSOLICITED_CONTACT'));
    fireEvent.click(screen.getByRole('button', { name: /send report/i }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/direct contact with alumni is not permitted/i);
    expect(screen.queryByText(/a moderator will review/i)).not.toBeInTheDocument();
  });

  it('US-47.1 moderation queue: a pending posting is only in the staff queue, never in discovery, until a decision is recorded', async () => {
    get.mockImplementation(async (url: string, config?: { params?: Record<string, unknown> }) => {
      if (url === '/alumni/jobs/moderation-queue') {
        if (config?.params?.state === 'APPROVED') {
          return {
            data: {
              items: [
                {
                  ...QUEUE_ITEM,
                  moderation_state: 'APPROVED',
                  version: 2,
                  report_count: 0,
                  latest_decision: {
                    decision: 'APPROVED',
                    reason: 'Employer confirmed',
                    posting_version: 1,
                    decided_at: '2026-11-03T10:00:00.000Z',
                  },
                },
              ],
              next_cursor: null,
            },
          };
        }
        return { data: { items: [QUEUE_ITEM], next_cursor: null } };
      }
      // Discovery: the server returns nothing for an undecided posting.
      return { data: { items: [], next_cursor: null } };
    });
    render(<AlumniJobsPanel />);
    expect(await screen.findByText(/no job postings to show/i)).toBeInTheDocument();
    expect(screen.queryByText(QUEUE_ITEM.title)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /moderation queue/i }));
    const pending = await screen.findByRole('article', { name: /junior data analyst/i });
    expect(within(pending).getByText(/waiting for a decision/i)).toBeInTheDocument();
    expect(within(pending).queryByText(/last decision/i)).not.toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/alumni/jobs/moderation-queue', {
      params: { organization_id: SCHOOL, limit: 25, state: 'PENDING' },
    });

    fireEvent.click(screen.getByRole('button', { name: /live \(can be withdrawn\)/i }));
    const live = await screen.findByRole('article', { name: /junior data analyst/i });
    expect(await within(live).findByText(/last decision: approved .* reason: employer confirmed/i)).toBeInTheDocument();
    expect(within(live).getByText('Abuse reports: none.')).toBeInTheDocument();
    expect(live.textContent ?? '').not.toMatch(CLAIM_WORDS);
    expect(live.textContent ?? '').not.toContain(POSTING_ID);
  });
});
