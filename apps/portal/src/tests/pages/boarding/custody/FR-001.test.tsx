/**
 * FR-001 (BP-BOARDING-CUSTODY-001) — portal slice. The dormitory dashboard
 * exposes no welfare or clinical detail even if the server sent some: the
 * response is reduced by an allow-list before rendering. Approving leave is a
 * count, never a departure or a physical state.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import DormitoryCustodyDashboard from '@/pages/boarding/DormitoryCustodyDashboard';
import { toCustodyDashboard } from '@/lib/api/boarding/custody-dashboard';
import { DORM_ID, renderAt, WELFARE_WORDS } from './custody-test-utils';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: api }));

const LEAKY = {
  dormitory_id: DORM_ID,
  name: 'Simba House',
  welfare_notes: 'Counselling session about family matter',
  counts: {
    capacity: 20,
    rooms: 5,
    placements: 18,
    pending_leave_requests: 1,
    leave_not_returned: 4,
    overdue_not_arrived: 0,
    clinic_visits: 7,
  },
  physical_state_counts: { NOT_RECORDED: 15, PRESENT: 2, AT_HOME: 1 },
  learners: [{ first_name: 'Baraka', medical_condition: 'asthma', guardian_phone: '+254700000000' }],
};

describe('FR-001 custody dashboard allow-list', () => {
  beforeEach(() => api.get.mockReset());

  it('keeps only named counts and the three physical states', () => {
    const projected = toCustodyDashboard(LEAKY);
    expect(Object.keys(projected).sort()).toEqual(['counts', 'dormitory_id', 'name', 'physical_state_counts']);
    expect(Object.keys(projected.counts)).not.toContain('clinic_visits');
    // An unknown state (AT_HOME) is never a fact: it is counted as not recorded.
    expect(projected.physical_state_counts).toEqual({ NOT_RECORDED: 16, PRESENT: 2, ABSENT: 0 });
  });

  it('renders no welfare, clinical or contact value from a leaky response', async () => {
    api.get.mockResolvedValue({ data: LEAKY });
    const { container } = renderAt(<DormitoryCustodyDashboard />, {
      path: '/boarding/dormitories/:id/dashboard',
      url: `/boarding/dormitories/${DORM_ID}/dashboard`,
    });
    await screen.findByText('Simba House');
    const text = container.textContent ?? '';
    expect(text).not.toMatch(WELFARE_WORDS);
    expect(text).not.toContain('Baraka');
    expect(text).not.toContain('+254700000000');
    expect(text).not.toContain('asthma');
  });

  it('shows leave as counts only: no departure or return is implied', async () => {
    api.get.mockResolvedValue({ data: LEAKY });
    renderAt(<DormitoryCustodyDashboard />, {
      path: '/boarding/dormitories/:id/dashboard',
      url: `/boarding/dormitories/${DORM_ID}/dashboard`,
    });
    expect(await screen.findByText('On approved leave, return not recorded')).toBeInTheDocument();
    expect(screen.queryByText(/departed/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/at home/i)).not.toBeInTheDocument();
  });

  it('renders a missing count as Not recorded, never as zero', async () => {
    api.get.mockResolvedValue({
      data: { dormitory_id: DORM_ID, name: 'Tembo', counts: { placements: 3 }, physical_state_counts: {} },
    });
    renderAt(<DormitoryCustodyDashboard />, {
      path: '/boarding/dormitories/:id/dashboard',
      url: `/boarding/dormitories/${DORM_ID}/dashboard`,
    });
    await screen.findByText('Tembo');
    expect(screen.getAllByText('Not recorded').length).toBeGreaterThanOrEqual(5);
  });
});
