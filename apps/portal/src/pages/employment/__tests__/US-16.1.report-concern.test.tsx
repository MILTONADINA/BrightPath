/**
 * US-16.1 — Record a protected complaint or safeguarding report (portal projection).
 * Covers the visible part of BP-EMPLOYMENT-GRIEVANCE-AC-001,
 * BP-EMPLOYMENT-COMPLAINT-INTAKE-AC-001 and BP-EMPLOYMENT-SAFEGUARDING-REPORT-AC-001:
 * separate complaint / safeguarding choices, confidentiality and retaliation notices,
 * one intent id reused on retry, no identifier fields, status-chip-only success,
 * and the denied, offline and status-only "My concerns" states.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { apiError, networkError, renderAt, setOnline } from './employmentTestUtils';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));

import ReportConcernPage from '../ReportConcernPage';
import MyConcernsPage from '../MyConcernsPage';

describe('US-16.1 report a concern', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    setOnline(true);
  });
  afterEach(() => setOnline(true));

  it('separates complaint from safeguarding report and states confidentiality limits and retaliation protection', () => {
    renderAt(<ReportConcernPage />);
    expect(screen.getAllByRole('radio', { name: /workplace complaint/i })[0]).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /safeguarding report/i })).toBeInTheDocument();
    expect(screen.getByText(/does not create a finding, a sanction or a report to anyone outside/i)).toBeInTheDocument();
    expect(screen.getByText(/supervisor can see at most that a case exists/i)).toBeInTheDocument();
    expect(screen.getByText(/protected from retaliation/i)).toBeInTheDocument();
    expect(screen.getByText(/nothing chosen yet/i)).toBeInTheDocument();
  });

  it('submits a complaint with one intent id as body intent_id and Idempotency-Key, and shows only a status chip', async () => {
    post.mockResolvedValue({ data: { id: 'c1', status: 'received', category: 'conduct_concern', allegation_ref: 'secret' } });
    const user = userEvent.setup();
    renderAt(<ReportConcernPage />);
    await user.click(screen.getAllByRole('radio', { name: /workplace complaint/i })[0]);
    await user.click(screen.getByRole('radio', { name: /conduct i am concerned about/i }));
    await user.type(screen.getByLabelText(/your reference/i), 'Staff room, 12 Nov');
    await user.click(screen.getByRole('button', { name: /send/i }));

    await screen.findByTestId('status-chip');
    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe('/staff/employment-complaints');
    expect(body).toEqual({ intent_id: expect.any(String), category: 'conduct_concern', allegation_ref: 'Staff room, 12 Nov' });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(screen.getByTestId('status-chip')).toHaveAccessibleName(/status: received/i);
    expect(screen.queryByText(/secret/)).not.toBeInTheDocument();
  });

  it('reuses the same intent id when the identical draft is retried after a network failure', async () => {
    post.mockRejectedValueOnce(networkError()).mockResolvedValueOnce({ data: { report: { id: 's1', status: 'received' } } });
    const user = userEvent.setup();
    renderAt(<ReportConcernPage />);
    await user.click(screen.getByRole('radio', { name: /safeguarding report/i }));
    await user.click(screen.getByRole('radio', { name: /no one is in immediate danger/i }));
    await user.type(screen.getByLabelText(/short summary/i), 'Concern about a pupil on the bus');
    await user.click(screen.getByRole('button', { name: /send/i }));
    await user.click(await screen.findByRole('button', { name: /try again/i }));
    await screen.findByTestId('status-chip');
    expect(post).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[0][0]).toBe('/staff/employment-safeguarding-reports');
    expect(post.mock.calls[1][1].intent_id).toBe(post.mock.calls[0][1].intent_id);
    expect(post.mock.calls[0][1]).not.toHaveProperty('category');
  });

  it('refuses identifier-like text and announces an error summary without sending', async () => {
    const user = userEvent.setup();
    renderAt(<ReportConcernPage />);
    await user.click(screen.getByRole('radio', { name: /safeguarding report/i }));
    await user.click(screen.getByRole('radio', { name: /no one is in immediate danger/i }));
    await user.type(screen.getByLabelText(/short summary/i), 'ID 12345678 involved');
    await user.click(screen.getByRole('button', { name: /send/i }));
    const summary = await screen.findByTestId('error-summary');
    expect(summary).toHaveAttribute('role', 'alert');
    expect(within(summary).getByText(/remove email addresses, phone numbers or id numbers/i)).toBeInTheDocument();
    await waitFor(() => expect(summary).toHaveFocus());
    expect(post).not.toHaveBeenCalled();
  });

  it('shows the denied state when the operation is not admitted', async () => {
    post.mockRejectedValue(apiError(404, 'RELEASE.OPERATION.DISABLED'));
    const user = userEvent.setup();
    renderAt(<ReportConcernPage />);
    await user.click(screen.getAllByRole('radio', { name: /workplace complaint/i })[0]);
    await user.click(screen.getByRole('radio', { name: /how i have been treated/i }));
    await user.type(screen.getByLabelText(/your reference/i), 'Monday meeting');
    await user.click(screen.getByRole('button', { name: /send/i }));
    expect(await screen.findByTestId('denied-state')).toBeInTheDocument();
  });

  it('shows the offline state and does not send while offline', async () => {
    setOnline(false);
    renderAt(<ReportConcernPage />);
    expect(screen.getByText(/online required; nothing is saved here/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /send/i })).toBeDisabled();
  });

  it('My concerns shows status only, never allegation text', async () => {
    get.mockImplementation((url: string) =>
      Promise.resolve(
        url.includes('complaints')
          ? { data: { items: [{ id: 'c1', status: 'received', received_on: '2026-11-10', allegation_ref: 'private-ref' }] } }
          : { data: { data: [], meta: { total: 0, limit: 25, hasMore: false, nextCursor: null } } },
      ),
    );
    renderAt(<MyConcernsPage />);
    expect(await screen.findByTestId('status-chip')).toBeInTheDocument();
    expect(screen.queryByText(/private-ref/)).not.toBeInTheDocument();
    expect(await screen.findByText(/nothing here yet/i)).toBeInTheDocument();
  });
});
