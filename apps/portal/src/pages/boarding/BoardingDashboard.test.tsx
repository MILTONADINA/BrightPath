/**
 * BPA-BOARDING D4 (feature 06) — BoardingDashboard against a mocked backend
 * API. The real hooks, mappers and page render the rows the API returns.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { format } from 'date-fns';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import BoardingDashboard from '@/pages/boarding/BoardingDashboard';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1' },
    profile: { id: 'u1', tenant_id: 't1' },
    hasRole: () => false,
  }),
}));

const HEALTH_DETAIL = 'Asthma review at the clinic; counselling referral';
const CONDUCT_DETAIL = 'Suspended for bullying in dormitory';

function page<T>(rows: T[]) {
  return { data: { success: true, data: rows, meta: { nextCursor: null, hasMore: false } } };
}

function renderDashboard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <BoardingDashboard />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  api.get.mockImplementation((path: string) => {
    if (path.startsWith('/boarding/dormitories')) {
      return Promise.resolve(
        page([
          {
            id: 'd1',
            name: 'Kilimanjaro House',
            capacity: 40,
            is_active: true,
            gender_restriction: 'female',
          },
        ])
      );
    }
    if (path.startsWith('/boarding/leave-requests')) {
      return Promise.resolve(
        page([
          {
            id: 'e1',
            student_id: 's1',
            status: 'approved',
            leave_start: '2026-03-25T08:00:00.000Z',
            leave_end: '2026-03-27T18:00:00.000Z',
            reason: HEALTH_DETAIL,
            notes: CONDUCT_DETAIL,
            students: { first_name: 'Amara', last_name: 'Okonkwo', admission_number: 'A-1' },
          },
        ])
      );
    }
    return Promise.reject(new Error(`unexpected GET ${path}`));
  });
});

describe('BPA-BOARDING D4', () => {
  it('BP-BOARDING-WELFARE-AC-001: Welfare: a dormitory dashboard cannot reveal health/conduct/counseling detail', async () => {
    const user = userEvent.setup();
    renderDashboard();
    expect(await screen.findAllByText('Kilimanjaro House')).not.toHaveLength(0);
    // Open the exeat tab so the leave rows (which carry the detail) render.
    await user.click(screen.getByRole('tab', { name: 'Exeat Requests' }));
    expect(await screen.findByText('approved')).toBeInTheDocument();
    expect(screen.getByText('1 requests')).toBeInTheDocument();

    // Health, conduct and counselling detail carried by the rows never renders.
    const text = document.body.textContent ?? '';
    expect(text).not.toContain(HEALTH_DETAIL);
    expect(text).not.toContain(CONDUCT_DETAIL);
    expect(text).not.toMatch(/asthma|counsel|bullying|suspended/i);
    expect(text).not.toContain('Okonkwo');

    // The dashboard neither links to nor reads the restricted welfare route.
    const hrefs = screen.getAllByRole('link').map((a) => a.getAttribute('href') ?? '');
    expect(hrefs.length).toBeGreaterThan(0);
    expect(hrefs.some((href) => /welfare/i.test(href))).toBe(false);
    const paths = api.get.mock.calls.map(([path]) => String(path));
    expect(paths.some((path) => /welfare/i.test(path))).toBe(false);
  });
});

function leaveRows(rows: Record<string, unknown>[]) {
  const dorms = api.get.getMockImplementation();
  api.get.mockImplementation((path: string) =>
    path.startsWith('/boarding/leave-requests') ? Promise.resolve(page(rows)) : dorms!(path)
  );
}

async function openLeaveTable() {
  const user = userEvent.setup();
  renderDashboard();
  await user.click(await screen.findByRole('tab', { name: 'Exeat Requests' }));
}

/** The cells of the leave row whose status badge reads `status`, keyed by column header. */
function cellsFor(status: string): Record<string, string> {
  const headers = screen.getAllByRole('columnheader').map((h) => h.textContent ?? '');
  const row = screen.getAllByRole('row').find((r) => within(r).queryByText(status));
  const cells = within(row!)
    .getAllByRole('cell')
    .map((c) => c.textContent ?? '');
  return Object.fromEntries(headers.map((h, i) => [h, cells[i]]));
}

// Covers the first Then clause of BP-BOARDING-CUSTODY-AC-001 through the page:
// approving leave marks neither departure nor return. Its handover-recheck and
// duplicate-return clauses are backend transitions this page does not perform.
describe('BoardingDashboard leave custody display', () => {
  it('shows an approved leave with no recorded sign-out as planned, not departed and not returned', async () => {
    leaveRows([
      {
        id: 'e1',
        student_id: 's1',
        status: 'approved',
        leave_start: '2026-03-25T08:00:00.000Z',
        leave_end: '2026-03-27T18:00:00.000Z',
        sign_out_time: null,
        sign_in_time: null,
        is_late_return: false,
        reason: 'Family visit',
      },
    ]);
    await openLeaveTable();
    expect(await screen.findByText('approved')).toBeInTheDocument();

    const cells = cellsFor('approved');
    expect(cells['Planned departure']).toBe(
      format(new Date('2026-03-25T08:00:00.000Z'), 'MMM d, yyyy')
    );
    expect(cells['Planned return']).toBe(
      format(new Date('2026-03-27T18:00:00.000Z'), 'MMM d, yyyy')
    );
    expect(cells['Departed']).toBe('Not departed');
    expect(cells['Returned']).toBe('Not returned');
  });
});

const observed = (iso: string) => format(new Date(iso), 'MMM d, yyyy HH:mm');

// Covers the first Then clause of BP-BOARDING-RETURN-AC-001 through the page:
// the expected return time is never shown as an observed arrival. Duplicate
// capture and unresolved discrepancies are served by /boarding/returns and
// /boarding/reconciliation-items, not by this page's leave list.
describe('BoardingDashboard leave return display', () => {
  it('shows only a recorded sign-in as the return and leaves an overdue departure not returned', async () => {
    leaveRows([
      {
        id: 'e2',
        student_id: 's2',
        status: 'departed',
        leave_start: '2026-03-20T08:00:00.000Z',
        leave_end: '2026-03-22T18:00:00.000Z',
        sign_out_time: '2026-03-20T09:15:00.000Z',
        sign_in_time: null,
        is_late_return: false,
        reason: 'Family visit',
      },
      {
        id: 'e3',
        student_id: 's3',
        status: 'returned',
        leave_start: '2026-03-10T08:00:00.000Z',
        leave_end: '2026-03-12T18:00:00.000Z',
        sign_out_time: '2026-03-10T08:30:00.000Z',
        sign_in_time: '2026-03-13T07:45:00.000Z',
        is_late_return: true,
        reason: 'Family visit',
      },
    ]);
    await openLeaveTable();
    expect(await screen.findByText('departed')).toBeInTheDocument();

    const away = cellsFor('departed');
    expect(away['Departed']).toBe(observed('2026-03-20T09:15:00.000Z'));
    expect(away['Returned']).toBe('Not returned');

    const back = cellsFor('returned');
    expect(back['Departed']).toBe(observed('2026-03-10T08:30:00.000Z'));
    expect(back['Returned']).toContain(observed('2026-03-13T07:45:00.000Z'));
    expect(back['Returned']).toContain('Late return');
    expect(back['Returned']).not.toContain(format(new Date('2026-03-12T18:00:00.000Z'), 'MMM d'));
  });
});
