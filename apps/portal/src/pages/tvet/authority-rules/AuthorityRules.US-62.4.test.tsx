/**
 * Feature 62 US-62.4 portal behaviour (BP-BLUEPRINT-0498/0499/0500-AC-001):
 * two accreditors keep their own vocabularies, no regulator is pre-selected,
 * the stored composition rule is displayed as data and the curriculum rule
 * history shows each version's own values. Written, not run (owner order).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const get = vi.fn();
vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: { get: (...a: unknown[]) => get(...a) },
}));

import { AccreditorVocabularySelector } from './AccreditorVocabularySelector';
import { RegulatorAuthoritySelector } from './RegulatorAuthoritySelector';
import { CompositionRuleDisplay } from './CompositionRuleDisplay';
import { CurriculumRuleHistory } from './CurriculumRuleHistory';

const ORG = '22222222-2222-4222-8222-222222222222';
const PROGRAMME = '55555555-5555-4555-8555-555555555555';

const base = {
  organization_id: ORG,
  supersedes_id: null,
  source_document_ref: 'reviewed-source',
  created_at: '2026-11-12T00:00:00.000Z',
};

function wrap(node: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{node}</QueryClientProvider>);
}

const page = (items: unknown[]) => ({ data: { items, next_cursor: null } });

beforeEach(() => get.mockReset());

describe('US-62.4 authority rule screens', () => {
  it('BP-BLUEPRINT-0498-AC-001: lists two accreditors with their own versions and selects none', async () => {
    get.mockResolvedValue(
      page([
        {
          ...base,
          id: 'v-a',
          version_no: 3,
          accreditor_id: 'a',
          accreditor_name: 'Accreditor A',
          competencies: [],
          result_terms: [{ term: 'met', label: 'Met' }],
        },
        {
          ...base,
          id: 'v-b',
          version_no: 1,
          accreditor_id: 'b',
          accreditor_name: 'Accreditor B',
          competencies: [],
          result_terms: [{ term: 'proficient', label: 'Proficient' }],
        },
      ])
    );
    const onChange = vi.fn();
    wrap(<AccreditorVocabularySelector organizationId={ORG} value={null} onChange={onChange} />);
    expect(await screen.findByText('No accreditor is chosen for you.')).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByText('Met')).not.toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/tvet/accreditor-vocabulary-versions', {
      params: { organization_id: ORG, limit: 50 },
    });
  });

  it('BP-BLUEPRINT-0499-AC-001: no regulator is pre-selected and an empty list assumes none', async () => {
    get.mockResolvedValueOnce(page([]));
    const onChange = vi.fn();
    wrap(<RegulatorAuthoritySelector organizationId={ORG} value={null} onChange={onChange} />);
    expect(await screen.findByText(/No regulator is assumed/)).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0499-AC-001: shows the stored composition rule, not a "both competent" default', async () => {
    get.mockResolvedValueOnce(
      page([
        {
          ...base,
          id: 'r-1',
          version_no: 1,
          programme_id: PROGRAMME,
          regulator_authority_version_id: 'reg-v',
          accreditor_vocabulary_version_id: 'voc-v',
          composition_rule: {
            operator: 'any_of',
            components: [{ evidence: 'practical', minimum_score: '62.5', maximum_score: '100' }],
            award_term: 'certified',
            not_awarded_term: 'not_certified',
          },
        },
      ])
    );
    wrap(<CompositionRuleDisplay organizationId={ORG} programmeId={PROGRAMME} />);
    expect(await screen.findByText('Any one of these is enough:')).toBeInTheDocument();
    expect(screen.getByText('Practical: score at least 62.5 out of 100')).toBeInTheDocument();
    expect(screen.queryByText(/competent/i)).not.toBeInTheDocument();
  });

  it('BP-BLUEPRINT-0499-AC-001: a programme without a rule version shows that no decision can be made', async () => {
    get.mockResolvedValueOnce(page([]));
    wrap(<CompositionRuleDisplay organizationId={ORG} programmeId={PROGRAMME} />);
    expect(await screen.findByText(/No certification decision can be made/)).toBeInTheDocument();
  });

  it('BP-BLUEPRINT-0500-AC-001: curriculum history shows each version exactly as stored', async () => {
    get.mockResolvedValueOnce(
      page([
        {
          ...base,
          id: 'c-2',
          version_no: 2,
          programme_id: PROGRAMME,
          duration: { value: '18', unit: 'months' },
          credit: { system: 'Fixture', total_required: '95.5', unit_label: 'units' },
          grading: {
            scale_name: 'Fixture',
            bands: [{ label: 'A', minimum: '75', maximum: '100', passing: true }],
          },
          practical: { required: true, minimum_hours: 310 },
          attachment: { required: false, minimum_weeks: null },
        },
      ])
    );
    wrap(<CurriculumRuleHistory organizationId={ORG} programmeId={PROGRAMME} />);
    const table = await screen.findByRole('table', { name: 'Curriculum rule versions' });
    expect(within(table).getByText('18 months')).toBeInTheDocument();
    expect(within(table).getByText('Required, 310 hours')).toBeInTheDocument();
    expect(within(table).getByText('Not required')).toBeInTheDocument();
  });

  it('BP-BLUEPRINT-0500-AC-001: no curriculum version means nothing is assumed', async () => {
    get.mockResolvedValueOnce(page([]));
    wrap(<CurriculumRuleHistory organizationId={ORG} programmeId={PROGRAMME} />);
    expect(await screen.findByText(/are not assumed/)).toBeInTheDocument();
  });
});
