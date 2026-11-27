/**
 * features/feature-62 D4 anchor (FR-007, BP-BLUEPRINT-0499-AC-001): the
 * Competency Assessments page binds certification to the selected regulator
 * authority version and the programme rule that authority supplied. No
 * regulator is pre-selected (not even one from Kenya), the page stays in the
 * AUTHORITY_REQUIRED state until an exact rule governs, and the composition
 * shown is the selected authority's own. Written, not run (owner order).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const ORG = '22222222-2222-4222-8222-222222222222';
const PROGRAMME = '55555555-5555-4555-8555-555555555555';
const get = vi.fn();
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get: (...a: unknown[]) => get(...a) } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => ORG, profile: { school_id: ORG } }),
}));
vi.mock('@/hooks/useTvet', () => ({
  useCompetencyAssessments: () => ({
    data: [
      {
        id: 'as-1',
        student_id: 'st-1',
        competency_unit_id: 'u-1',
        assessment_date: '2026-11-01',
        theory_result: 'competent',
        practical_result: null,
        overall_result: 'competent',
        competency_units: { unit_title: 'Electrical installation' },
        students: { first_name: 'Ama', last_name: 'Mensah' },
      },
    ],
    isLoading: false,
    error: null,
  }),
  useCompetencyUnits: () => ({ data: [], error: null }),
  useCreateCompetencyAssessment: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('@/hooks/useAcademicData', () => ({
  usePrograms: () => ({ data: [{ id: PROGRAMME, name: 'Diploma in Electrical Engineering' }] }),
}));

import CompetencyAssessments from './CompetencyAssessments';

const base = {
  organization_id: ORG,
  supersedes_id: null,
  source_document_ref: 'reviewed-source',
  created_at: '2026-11-12T00:00:00.000Z',
};
const KENYAN = { ...base, id: 'reg-ke', version_no: 4, regulator_id: 'r-ke', regulator_name: 'NITA', jurisdiction_country: 'KE', effective_from: '2025-01-01' };
const SELECTED = { ...base, id: 'reg-gh', version_no: 2, regulator_id: 'r-gh', regulator_name: 'Regulator Z', jurisdiction_country: 'GH', effective_from: '2026-01-01' };

const ruleFor = (regulatorId: string, version: number, composition: unknown) => ({
  ...base,
  id: `rule-${regulatorId}`,
  version_no: version,
  programme_id: PROGRAMME,
  regulator_authority_version_id: regulatorId,
  accreditor_vocabulary_version_id: 'vocab-1',
  composition_rule: composition,
});

const KENYAN_RULE = ruleFor(KENYAN.id, 5, {
  operator: 'all_of',
  components: [
    { evidence: 'theory', satisfying_terms: ['competent'] },
    { evidence: 'practical', satisfying_terms: ['competent'] },
  ],
  award_term: 'Competent',
  not_awarded_term: 'Not yet competent',
});
const SELECTED_RULE = ruleFor(SELECTED.id, 2, {
  operator: 'any_of',
  components: [{ evidence: 'practical', minimum_score: '60', maximum_score: '100' }],
  award_term: 'Certified',
  not_awarded_term: 'Not certified',
});

function route(url: string) {
  if (url === '/tvet/regulator-authority-versions') {
    return Promise.resolve({ data: { items: [KENYAN, SELECTED], next_cursor: null } });
  }
  if (url === `/tvet/programmes/${PROGRAMME}/certification-rule-versions`) {
    return Promise.resolve({ data: { items: [KENYAN_RULE, SELECTED_RULE], next_cursor: null } });
  }
  return Promise.reject(new Error(`unexpected ${url}`));
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <CompetencyAssessments />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  get.mockReset();
  get.mockImplementation((url: string) => route(url));
});

describe('CompetencyAssessments', () => {
  it('BP-BLUEPRINT-0499-AC-001: Certification binds to the selected regulator, not a Kenyan default', async () => {
    const user = userEvent.setup();
    renderPage();

    // Nothing is pre-selected: AUTHORITY_REQUIRED, and no decision label.
    expect(await screen.findByTestId('certification-authority-required')).toHaveTextContent('AUTHORITY_REQUIRED');
    const row = screen.getByText('Electrical installation').closest('tr') as HTMLElement;
    expect(within(row).getByText('Authority required')).toBeInTheDocument();
    expect(within(row).getByText('Missing evidence')).toBeInTheDocument();
    expect(within(row).queryByText(/^(C|NYC|Competent)$/)).not.toBeInTheDocument();
    expect(screen.queryByText('Not Yet Competent')).not.toBeInTheDocument();

    await user.click(screen.getByRole('combobox', { name: 'Programme' }));
    await user.click(await screen.findByRole('option', { name: 'Diploma in Electrical Engineering' }));
    const regulator = await screen.findByRole('combobox', { name: 'Regulator authority version' });
    // The Kenyan regulator is listed but NOT chosen for the user.
    expect(regulator).not.toHaveTextContent('NITA');
    expect(screen.getByTestId('certification-authority-required')).toBeInTheDocument();

    await user.click(regulator);
    await user.click(await screen.findByRole('option', { name: /Regulator Z \(GH\)/ }));

    // The selected authority's own rule governs; the Kenyan composition never enters.
    const bound = await screen.findByTestId('certification-bound-rule');
    expect(bound).toHaveTextContent('Certification rule version 2 from Regulator Z (GH), authority version 2');
    expect(within(bound).getByText('Any one of these is enough:')).toBeInTheDocument();
    expect(within(bound).getByText('Practical: score at least 60 out of 100')).toBeInTheDocument();
    expect(within(bound).queryByText(/Theory/)).not.toBeInTheDocument();
    expect(within(bound).queryByText(/NITA/)).not.toBeInTheDocument();
    expect(within(row).getByText('Awaiting the server decision under rule version 2')).toBeInTheDocument();
    expect(screen.queryByTestId('certification-authority-required')).not.toBeInTheDocument();
  });
});
