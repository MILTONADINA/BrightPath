/**
 * features/feature-62 D4 anchor (FR-006, BP-BLUEPRINT-0498-AC-001): the
 * Competency Units page shows the exact accreditor vocabulary version each
 * unit is bound to; two accreditors keep two vocabularies and no universal
 * pass label appears. Written, not run (owner order 2026-11-10).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const ORG = '22222222-2222-4222-8222-222222222222';
const { get, units } = vi.hoisted(() => ({ get: vi.fn(), units: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get: (...a: unknown[]) => get(...a) } }));
vi.mock('@/lib/backend-api', () => ({ backendApi: { get: (...a: unknown[]) => get(...a) } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => ORG, profile: { school_id: ORG } }),
}));

vi.mock('@/hooks/useTvet', () => ({
  useCompetencyUnits: () => units(),
  useCreateCompetencyUnit: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateCompetencyUnit: () => ({ mutate: vi.fn(), isPending: false }),
  useDeleteCompetencyUnit: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('@/hooks/useAcademicData', () => ({ usePrograms: () => ({ data: [] }) }));

import CompetencyUnits from './CompetencyUnits';

const base = {
  organization_id: ORG,
  supersedes_id: null,
  source_document_ref: 'reviewed-source',
  created_at: '2026-11-12T00:00:00.000Z',
};

const VOCAB_A = {
  ...base,
  id: 'aaaaaaaa-0000-4000-8000-000000000003',
  version_no: 3,
  accreditor_id: 'acc-a',
  accreditor_name: 'Accreditor A',
  competencies: [{ code: 'ELE-101', title: 'Wiring', status: 'active' }],
  result_terms: [
    { term: 'met', label: 'Met' },
    { term: 'not_met', label: 'Not yet met' },
  ],
};
const VOCAB_B = {
  ...base,
  id: 'bbbbbbbb-0000-4000-8000-000000000001',
  version_no: 1,
  accreditor_id: 'acc-b',
  accreditor_name: 'Accreditor B',
  competencies: [{ code: 'WLD-201', title: 'Welding', status: 'active' }],
  result_terms: [
    { term: 'proficient', label: 'Proficient' },
    { term: 'developing', label: 'Developing' },
  ],
};

const unit = (id: string, code: string, vocabularyVersionId: string | null) => ({
  id,
  code,
  title: `${code} title`,
  level: '4',
  program_id: 'prog-1',
  theory_hours: 10,
  practical_hours: 20,
  tenant_id: 'tenant-1',
  accreditor_vocabulary_version_id: vocabularyVersionId,
});

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <CompetencyUnits />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

const rowOf = (code: string) => screen.getByText(code).closest('tr') as HTMLElement;

beforeEach(() => {
  get.mockReset();
  units.mockReturnValue({
    data: [
      unit('u-1', 'ELE-101', VOCAB_A.id),
      unit('u-2', 'WLD-201', VOCAB_B.id),
      unit('u-3', 'GEN-001', null),
    ],
    isLoading: false,
    error: null,
  });
  get.mockResolvedValue({ data: { items: [VOCAB_A, VOCAB_B], next_cursor: null } });
});

describe('CompetencyUnits', () => {
  it('BP-BLUEPRINT-0498-AC-001: Two accreditors keep two competency vocabularies', async () => {
    renderPage();

    // Each unit shows its own exact accreditor version, never another's.
    expect(await within(rowOf('ELE-101')).findByText('Accreditor A - version 3')).toBeInTheDocument();
    expect(within(rowOf('ELE-101')).queryByText(/Accreditor B/)).not.toBeInTheDocument();
    expect(within(rowOf('WLD-201')).getByText('Accreditor B - version 1')).toBeInTheDocument();
    expect(within(rowOf('WLD-201')).queryByText(/Accreditor A/)).not.toBeInTheDocument();
    // A unit with no recorded binding is not given one.
    expect(within(rowOf('GEN-001')).getByText('Not bound to a vocabulary version')).toBeInTheDocument();

    // Each vocabulary keeps its own result words.
    const a = screen.getByTestId(`vocabulary-${VOCAB_A.id}`);
    const b = screen.getByTestId(`vocabulary-${VOCAB_B.id}`);
    expect(within(a).getByText('Met')).toBeInTheDocument();
    expect(within(a).queryByText('Proficient')).not.toBeInTheDocument();
    expect(within(b).getByText('Proficient')).toBeInTheDocument();
    expect(within(b).queryByText('Met')).not.toBeInTheDocument();

    // No universal pass label anywhere on the page.
    expect(screen.queryByText(/^pass(ed)?$/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/^competent$/i)).not.toBeInTheDocument();

    // Read through the backend, scoped to the acting school, bounded page.
    expect(get).toHaveBeenCalledWith('/tvet/accreditor-vocabulary-versions', {
      params: { organization_id: ORG, limit: 50 },
    });
  });
});
