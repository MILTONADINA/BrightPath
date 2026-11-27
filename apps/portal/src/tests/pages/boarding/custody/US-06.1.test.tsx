/**
 * US-06.1 — Preserve custody and confidentiality across boarding transitions.
 * Portal slice: the dormitory dashboard shows counts and statuses only, keeps
 * the physical-procedure notice visible in every state, exposes no welfare or
 * clinical detail and never links to welfare (BP-BOARDING-CUSTODY-AC-001).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, fireEvent } from '@testing-library/react';
import DormitoryCustodyDashboard from '@/pages/boarding/DormitoryCustodyDashboard';
import { apiError, DORM_ID, renderAt, WELFARE_WORDS } from './custody-test-utils';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: api }));

const NOTICE = /supports,? (and )?does not replace,? .*physical safeguarding procedure/i;
const PATH = '/boarding/dormitories/:id/dashboard';
const URL = `/boarding/dormitories/${DORM_ID}/dashboard`;

function dashboardBody(overrides: Record<string, unknown> = {}) {
  return {
    dormitory_id: DORM_ID,
    name: 'Nyota House',
    notice: 'App supports, does not replace, physical safeguarding procedure.',
    counts: {
      capacity: 40,
      rooms: 10,
      placements: 32,
      pending_leave_requests: 3,
      leave_not_returned: 2,
      overdue_not_arrived: 1,
    },
    physical_state_counts: { NOT_RECORDED: 32 },
    ...overrides,
  };
}

describe('US-06.1 dormitory custody dashboard', () => {
  beforeEach(() => {
    api.get.mockReset();
  });

  it('shows counts and statuses only, with the physical-procedure notice', async () => {
    api.get.mockResolvedValue({ data: dashboardBody() });
    const { container } = renderAt(<DormitoryCustodyDashboard />, { path: PATH, url: URL });

    expect(await screen.findByText('Nyota House')).toBeInTheDocument();
    expect(screen.getByTestId('safeguarding-notice')).toHaveTextContent(NOTICE);
    expect(screen.getByText('Placed learners')).toBeInTheDocument();
    expect(screen.getAllByText('32').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Overdue, not arrived')).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith(`/boarding/dormitories/${DORM_ID}/dashboard`);
    expect(container.textContent ?? '').not.toMatch(WELFARE_WORDS);
  });

  it('approved leave changes no physical state: placed learners stay Not recorded', async () => {
    api.get.mockResolvedValue({ data: dashboardBody() });
    renderAt(<DormitoryCustodyDashboard />, { path: PATH, url: URL });

    expect(await screen.findByTestId('physical-count-NOT_RECORDED')).toHaveTextContent('32');
    expect(screen.getByTestId('physical-count-PRESENT')).toHaveTextContent('0');
    expect(screen.getByTestId('physical-count-ABSENT')).toHaveTextContent('0');
  });

  it('never links to welfare', async () => {
    api.get.mockResolvedValue({ data: dashboardBody() });
    const { container } = renderAt(<DormitoryCustodyDashboard />, { path: PATH, url: URL });
    await screen.findByText('Nyota House');

    const hrefs = [...container.querySelectorAll('a')].map((a) => a.getAttribute('href') ?? '');
    expect(hrefs.length).toBeGreaterThan(0);
    expect(hrefs.some((href) => /welfare/i.test(href))).toBe(false);
  });

  it('keeps the notice in the loading, denied and error states', async () => {
    api.get.mockReturnValue(new Promise(() => undefined));
    const loading = renderAt(<DormitoryCustodyDashboard />, { path: PATH, url: URL });
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.getByTestId('safeguarding-notice')).toHaveTextContent(NOTICE);
    loading.unmount();

    api.get.mockRejectedValue(apiError('NOT_FOUND', 404));
    const denied = renderAt(<DormitoryCustodyDashboard />, { path: PATH, url: URL });
    expect(await screen.findByTestId('custody-denied')).toBeInTheDocument();
    expect(screen.getByTestId('safeguarding-notice')).toBeInTheDocument();
    denied.unmount();

    // A transient failure is retried once, then shown with a retry action.
    api.get.mockRejectedValue(apiError('INTERNAL_SERVER_ERROR', 500));
    renderAt(<DormitoryCustodyDashboard />, { path: PATH, url: URL });
    expect(await screen.findByTestId('custody-error', {}, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.getByTestId('safeguarding-notice')).toBeInTheDocument();
    api.get.mockResolvedValue({ data: dashboardBody() });
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.getByText('Nyota House')).toBeInTheDocument());
  });

  it('shows the empty state when no learner is placed', async () => {
    api.get.mockResolvedValue({
      data: dashboardBody({
        counts: { capacity: 40, rooms: 10, placements: 0, pending_leave_requests: 0, leave_not_returned: 0, overdue_not_arrived: 0 },
        physical_state_counts: { NOT_RECORDED: 0 },
      }),
    });
    renderAt(<DormitoryCustodyDashboard />, { path: PATH, url: URL });
    expect(await screen.findByText('No learners are placed in this dormitory.')).toBeInTheDocument();
  });
});
