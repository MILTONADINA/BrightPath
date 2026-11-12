// Feature 28 FR-006 (features/feature-28-offline-recovery.md, Screen
// Requirements, Portal): operator profile-admission read view.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError, AxiosHeaders } from 'axios';

const get = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: (...args: unknown[]) => get(...args) } }));

import ProfileAdmissionView from '@/pages/platform/ProfileAdmissionView';

const NONE_BOUNDARY = {
  profile_id: 'FIRST_SCHOOL_PORTAL_V1',
  profile_generation: 1,
  offline_capable_portion: 'none',
  recovery_point: 'none',
  attention_states_owner: 'BPB-API-SYNC',
  evidence_cohort_ids: [],
};

function httpError(status: number): AxiosError {
  const headers = new AxiosHeaders();
  return new AxiosError('failed', String(status), { headers }, undefined, {
    status,
    statusText: String(status),
    headers,
    config: { headers },
    data: {},
  });
}

function respond(admissions: () => Promise<unknown>, boundary: () => Promise<unknown> = async () => ({ data: NONE_BOUNDARY })) {
  get.mockImplementation((url: string) =>
    url === '/offline/recovery/boundary' ? boundary() : admissions(),
  );
}

function renderView() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ProfileAdmissionView />
    </QueryClientProvider>,
  );
}

describe('FR-006 ProfileAdmissionView', () => {
  beforeEach(() => get.mockReset());

  it('states "none" for FIRST_SCHOOL_PORTAL_V1 and shows the empty state', async () => {
    respond(async () => ({ data: { data: [], next_cursor: null } }));
    renderView();
    expect(await screen.findByText('no profile admitted')).toBeInTheDocument();
    expect(await screen.findByTestId('offline-capable-portion')).toHaveTextContent(/^none$/);
    expect(screen.getByText(/FIRST_SCHOOL_PORTAL_V1/)).toBeInTheDocument();
    // Reads go only through the backend API client, with no profile selector.
    expect(get).toHaveBeenCalledWith('/offline/recovery/boundary');
    expect(get).toHaveBeenCalledWith('/offline/recovery/admissions', { params: { limit: 100 } });
  });

  it('renders a loading skeleton while the reads are pending', () => {
    respond(() => new Promise(() => undefined), () => new Promise(() => undefined));
    renderView();
    expect(screen.getByLabelText('Loading admitted tuples')).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByLabelText('Loading boundary statement')).toBeInTheDocument();
  });

  it('shows the denied state when the server refuses the audit/ops capability', async () => {
    respond(async () => { throw httpError(403); });
    renderView();
    expect(await screen.findByText(/do not have the audit\/ops capability/)).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('shows an error alert with a keyboard-operable retry on other failures', async () => {
    let calls = 0;
    respond(async () => {
      calls += 1;
      if (calls === 1) throw httpError(500);
      return { data: { data: [], next_cursor: null } };
    });
    renderView();
    const alert = await screen.findByText('Admitted tuples could not be loaded.');
    const retry = within(alert.closest('[role="alert"]') as HTMLElement).getByRole('button', { name: 'Retry' });
    retry.focus();
    await userEvent.keyboard('{Enter}');
    expect(await screen.findByText('no profile admitted')).toBeInTheDocument();
  });

  it('lists admitted tuples with operation and cohort ids, a text status and no personal data', async () => {
    respond(async () => ({
      data: {
        data: [
          {
            profile_id: 'FIXTURE_KE_PRIMARY_DAY_V1',
            country_code: 'KE',
            institution_type: 'PRIMARY_DAY',
            catalogue_operation_id: 'offline.preload',
            evidence_cohort_id: 'cohort-ke-primary-day-fixture',
            effective_from: '2026-11-01T00:00:00.000Z',
            effective_to: null,
            profile_generation: 3,
            stale: true,
          },
        ],
        next_cursor: null,
      },
    }));
    renderView();
    const table = await screen.findByRole('table', { name: 'Admitted offline-recovery tuples' });
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual([
      'Profile', 'Country', 'Institution type', 'Operation id', 'Evidence cohort',
      'Effective from', 'Effective to', 'Generation', 'Status',
    ]);
    expect(within(table).getByText('offline.preload')).toBeInTheDocument();
    expect(within(table).getByText('cohort-ke-primary-day-fixture')).toBeInTheDocument();
    expect(within(table).getByText('Stale: cohort superseded')).toBeInTheDocument();
    expect(within(table).getByText('open')).toBeInTheDocument();
    expect(table.textContent).not.toMatch(/@|user|email|phone/i);
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled();
  });
});
