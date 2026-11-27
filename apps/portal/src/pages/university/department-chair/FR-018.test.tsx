/**
 * features/feature-62 FR-018 row test (BP-TERTIARY-UNIT-APPOINT-001): the
 * display status of an appointment fact follows its interval (ended, expired
 * and not-yet-started offices are labelled as refusing office actions), the
 * office refusal codes map to plain messages, and appointment history is read
 * in bounded keyset pages. Written, not run (owner order 2026-11-10).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const ORG = '22222222-2222-4222-8222-222222222222';
const get = vi.fn();
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get: (...a: unknown[]) => get(...a) } }));

import { appointmentStatus, officeRefusalMessage, type AppointmentFact } from './appointmentFactsApi';
import { AppointmentFactsPanel } from './AppointmentFactsPanel';

const NOW = new Date('2026-11-12T10:00:00.000Z');
const fact = (extra: Partial<AppointmentFact>): AppointmentFact => ({
  id: 'ap-1',
  organization_id: ORG,
  stable_id: 's-1',
  version_no: 1,
  supersedes_id: null,
  office_code: 'DEPARTMENT_CHAIR',
  unit_kind: 'department',
  unit_stable_id: 'u-1',
  unit_version_id: 'uv-1',
  staff_id: 'staff-1',
  policy_ref: 'p-1',
  effective_from: '2026-01-01T00:00:00.000Z',
  effective_to: null,
  ended_at: null,
  end_reason: null,
  created_at: '2026-01-01T00:00:00.000Z',
  authority_effect: 'none',
  ...extra,
});

beforeEach(() => get.mockReset());

describe('FR-018 appointment facts', () => {
  it('status follows the office interval, not any grant', () => {
    expect(appointmentStatus(fact({}), NOW)).toBe('current');
    expect(appointmentStatus(fact({ ended_at: '2026-11-12T09:59:59.000Z' }), NOW)).toBe('ended');
    expect(appointmentStatus(fact({ effective_to: '2026-06-30T00:00:00.000Z' }), NOW)).toBe('expired');
    expect(appointmentStatus(fact({ effective_from: '2027-01-01T00:00:00.000Z' }), NOW)).toBe('not_started');
  });

  it('office refusals are keyed on the error code', () => {
    const err = (code: string) => ({ response: { status: 403, data: { code } } });
    expect(officeRefusalMessage(err('TERTIARY.OFFICE.NOT_HELD'))).toMatch(/needs a current office appointment/);
    expect(officeRefusalMessage(err('TERTIARY.OFFICE.ASSIGNMENT_INVALID'))).toMatch(/no longer has a valid assignment/);
    expect(officeRefusalMessage({ response: { status: 403, data: { code: 'SOMETHING.ELSE' } } })).toBeNull();
  });

  it('history is read in bounded keyset pages', async () => {
    get
      .mockResolvedValueOnce({ data: { data: [fact({ id: 'ap-1' })], meta: { limit: 50, hasMore: true, nextCursor: 'c-2' } } })
      .mockResolvedValueOnce({
        data: { data: [fact({ id: 'ap-2', office_code: 'DEAN', unit_kind: 'faculty' })], meta: { limit: 50, hasMore: false, nextCursor: null } },
      });
    render(
      <MemoryRouter>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <AppointmentFactsPanel organizationId={ORG} now={NOW} />
        </QueryClientProvider>
      </MemoryRouter>,
    );
    expect(await screen.findByTestId('appointment-ap-1')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Load more appointments' }));
    expect(await screen.findByTestId('appointment-ap-2')).toBeInTheDocument();
    expect(get).toHaveBeenLastCalledWith('/university/appointments', {
      params: { organization_id: ORG, limit: 50, cursor: 'c-2' },
    });
    expect(screen.queryByRole('button', { name: 'Load more appointments' })).not.toBeInTheDocument();
  });

  it('without a school nothing is requested', () => {
    render(
      <MemoryRouter>
        <QueryClientProvider client={new QueryClient()}>
          <AppointmentFactsPanel organizationId={null} />
        </QueryClientProvider>
      </MemoryRouter>,
    );
    expect(screen.getByText(/Choose a school first/)).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });
});
