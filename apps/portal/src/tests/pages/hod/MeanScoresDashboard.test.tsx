/**
 * Feature 01 FR-023 (J066): /hod/mean-scores shows the published mean score
 * report with each department's mean, in place of the earlier not-available
 * notice. Only the network is a stand-in.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AxiosError, AxiosHeaders } from 'axios';
import { axe } from 'jest-axe';

const api = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

import MeanScoresDashboard from '@/pages/hod/MeanScoresDashboard';

const row = (name: string, detail: Record<string, unknown>) => ({
  id: `${name}:school-1`, source_organization_id: 'school-1', currency: null, amount: null,
  detail: {
    assessment_name: name, subject_name: 'Physics', scored_count: 2, not_entered_count: 0,
    max_value: '100', mean_score: '55.00', mean_status: 'CALCULATED', ...detail,
  },
});

const REPORT = {
  projection: 'assessment-mean-scores', version: '1', rule_version: 'r1',
  consistency: {
    label: 'LIVE', labels: ['LIVE'], complete_exact_cohort: false,
    as_of: '2026-12-30T10:00:00Z', statement: 'Live view',
  },
  cohort: 'Authorized records',
  result: {
    shape: 'NETWORK_PAGE',
    rows: [
      row('Mechanics', {
        department_name: 'Sciences', department_mean_score: '60.00', department_mean_status: 'CALCULATED',
      }),
      row('Essay', {
        department_name: 'Languages', department_mean_score: null, department_mean_status: 'MIXED_MAXIMUM',
      }),
      row('Club', { department_name: null, department_mean_score: null, department_mean_status: null }),
    ],
  },
  meta: { consistency: 'LIVE_KEYSET', complete_cohort: false, limit: 25, hasMore: false, nextCursor: null },
};

function mount() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/hod/mean-scores']}>
        <main>
          <Routes>
            <Route path="/hod/mean-scores" element={<MeanScoresDashboard />} />
          </Routes>
        </main>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const cells = (name: string) =>
  within(screen.getByRole('row', { name: new RegExp(name) })).getAllByRole('cell').map((c) => c.textContent);

describe('MeanScoresDashboard (FR-023-AC-003)', () => {
  beforeEach(() => {
    api.get.mockReset();
  });

  it('FR-023-AC-003: shows each department with its mean, or why it is withheld', async () => {
    api.get.mockResolvedValue({ data: REPORT });
    const { container } = mount();
    await screen.findByRole('table', { name: 'Mean scores by assessment' });

    expect(cells('Mechanics').slice(-2)).toEqual(['Sciences', '60.00']);
    expect(cells('Essay').slice(-2)).toEqual(['Languages', 'Not shown: maximum marks differ']);
    expect(cells('Club').slice(-2)).toEqual(['-', '-']);
    expect(api.get).toHaveBeenCalledWith('/reports/assessment-mean-scores', { params: { limit: 25 } });
    expect(screen.queryByRole('textbox')).toBeNull();
    expect((await axe(container)).violations).toEqual([]);
  });

  it('FR-023-AC-003: a failed read is a failure with a retry, never an empty report', async () => {
    const config = { headers: new AxiosHeaders() };
    api.get.mockImplementation(() => Promise.reject(new AxiosError('failed', 'ERR_BAD_RESPONSE', config, {}, {
      status: 500, statusText: 'Error', headers: {}, config, data: {},
    })));
    mount();

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
  });
});
