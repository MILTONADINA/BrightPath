/**
 * features/feature-62 D4 anchor (FR-008, BP-BLUEPRINT-0500-AC-001): the
 * department-chair Course Overview tab shows the programme's own versioned
 * curriculum rule. A programme whose duration and grade scale differ from the
 * example is governed by its own latest version; example values never appear
 * as a fallback. Written, not run (owner order 2026-11-10).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const ORG = '22222222-2222-4222-8222-222222222222';
const PROGRAMME = '66666666-6666-4666-8666-666666666666';
const get = vi.fn();
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get: (...a: unknown[]) => get(...a) } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => ORG }),
}));

import { CourseOverviewTab } from './CourseOverviewTab';

const version = (no: number, months: string, scale: string, bands: Array<[string, string, string, boolean]>) => ({
  id: `cr-${no}`,
  organization_id: ORG,
  version_no: no,
  supersedes_id: no > 1 ? `cr-${no - 1}` : null,
  source_document_ref: `programme-handbook-v${no}`,
  created_at: '2026-11-12T00:00:00.000Z',
  programme_id: PROGRAMME,
  duration: { value: months, unit: 'months' },
  credit: { system: 'Programme credit', total_required: '95', unit_label: 'credits' },
  grading: {
    scale_name: scale,
    bands: bands.map(([label, minimum, maximum, passing]) => ({ label, minimum, maximum, passing })),
  },
  practical: { required: true, minimum_hours: 400 },
  attachment: { required: true, minimum_weeks: 10 },
});

const OLD = version(1, '36', 'Old scale', [['Credit', '50', '100', true]]);
const CURRENT = version(2, '30', 'Seven-point scale', [
  ['7', '6.5', '7', true],
  ['4', '3.5', '4.49', true],
  ['1', '0', '1.49', false],
]);

function renderTab(programmeId: string | null) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <CourseOverviewTab courses={[]} onCreateSection={vi.fn()} programmeId={programmeId} />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  get.mockReset();
  get.mockResolvedValue({ data: { items: [CURRENT, OLD], next_cursor: null } });
});

describe('CourseOverviewTab', () => {
  it('BP-BLUEPRINT-0500-AC-001: Polytechnic programmes outside the example are governed by their own rules', async () => {
    renderTab(PROGRAMME);

    const current = await screen.findByTestId('current-curriculum-rule');
    expect(within(current).getByText('Governing curriculum rule: version 2')).toBeInTheDocument();
    expect(within(current).getByText('30 months')).toBeInTheDocument();
    expect(within(current).getByText('95 credits (Programme credit)')).toBeInTheDocument();
    expect(within(current).getByText('Seven-point scale')).toBeInTheDocument();
    expect(within(current).getByText('1: 0 to 1.49 (not passing)')).toBeInTheDocument();
    expect(within(current).getByText('Required, 400 hours')).toBeInTheDocument();
    expect(within(current).getByText('Required, 10 weeks')).toBeInTheDocument();
    // The superseded version does not govern, but its history is preserved.
    expect(within(current).queryByText('36 months')).not.toBeInTheDocument();
    const history = screen.getByRole('table', { name: 'Curriculum rule versions' });
    expect(within(history).getAllByRole('row')).toHaveLength(3);
    // The programme's own rule is stated as such; no example stands in for it.
    expect(within(current).getByText(/No example duration, credit or grade scale is used in its place/)).toBeInTheDocument();

    expect(get).toHaveBeenCalledWith(`/university/programmes/${PROGRAMME}/curriculum-rule-versions`, {
      params: { organization_id: ORG, limit: 50 },
    });
  });
});
