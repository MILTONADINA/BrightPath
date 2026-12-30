/**
 * features/feature-62 FR-007 row test (BP-BLUEPRINT-0499-001): a programme
 * rule bound to a different regulator version never governs the selected one;
 * with no rule from the selected authority the binding is AUTHORITY_REQUIRED,
 * and the latest rule of the selected authority wins over older ones.
 * Written, not run (owner order 2026-11-10).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const ORG = '22222222-2222-4222-8222-222222222222';
const PROGRAMME = '55555555-5555-4555-8555-555555555555';
const get = vi.fn();
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get: (...a: unknown[]) => get(...a) } }));

import {
  CertificationBindingStatus,
  CertificationText,
  type CertificationSelection,
} from './competency-certification-panel';
import { AUTHORITY_REQUIRED, useCertificationBinding } from './competency-certification-panel.helpers';
import type { RegulatorVersion } from './authority-rules/authorityRulesApi';

const base = { organization_id: ORG, supersedes_id: null, source_document_ref: 'src', created_at: '2026-11-12T00:00:00.000Z' };
const REGULATOR: RegulatorVersion = {
  ...base, id: 'reg-x', version_no: 1, regulator_id: 'r-x', regulator_name: 'Regulator X', jurisdiction_country: 'NG', effective_from: '2026-01-01',
};
const composition = (award: string) => ({
  operator: 'all_of',
  components: [{ evidence: 'theory', satisfying_terms: ['met'] }],
  award_term: award,
  not_awarded_term: 'Not awarded',
});
const rule = (id: string, regulatorId: string, version: number, award: string) => ({
  ...base, id, version_no: version, programme_id: PROGRAMME, regulator_authority_version_id: regulatorId,
  accreditor_vocabulary_version_id: 'vocab-1', composition_rule: composition(award),
});

function Harness({ selection }: { selection: CertificationSelection }) {
  const binding = useCertificationBinding(ORG, selection);
  return (
    <>
      <CertificationBindingStatus binding={binding} />
      <CertificationText binding={binding} />
    </>
  );
}

const renderHarness = (selection: CertificationSelection) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <Harness selection={selection} />
    </QueryClientProvider>,
  );

beforeEach(() => get.mockReset());

describe('FR-007 certification binding', () => {
  it('a rule bound to another regulator is never used', async () => {
    get.mockResolvedValue({ data: { items: [rule('r1', 'reg-other', 9, 'Other award')], next_cursor: null } });
    renderHarness({ programmeId: PROGRAMME, regulator: REGULATOR });
    expect(await screen.findByText(/The selected authority has supplied no certification rule/)).toBeInTheDocument();
    expect(screen.getByTestId('certification-authority-required')).toHaveTextContent(AUTHORITY_REQUIRED);
    expect(screen.queryByText(/Other award/)).not.toBeInTheDocument();
    expect(screen.getByText('Authority required')).toBeInTheDocument();
  });

  it('the latest rule version of the selected authority governs', async () => {
    get.mockResolvedValue({
      data: { items: [rule('r1', 'reg-x', 1, 'Old award'), rule('r2', 'reg-x', 3, 'Current award')], next_cursor: null },
    });
    renderHarness({ programmeId: PROGRAMME, regulator: REGULATOR });
    expect(await screen.findByText(/Awarded result: Current award\./)).toBeInTheDocument();
    expect(screen.queryByText(/Old award/)).not.toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(`/tvet/programmes/${PROGRAMME}/certification-rule-versions`, {
      params: { organization_id: ORG, limit: 50 },
    });
  });

  it('without a regulator no regulator is assumed', () => {
    get.mockResolvedValue({ data: { items: [rule('r1', 'reg-x', 1, 'Some award')], next_cursor: null } });
    renderHarness({ programmeId: PROGRAMME, regulator: null });
    expect(screen.getByText(/No regulator is chosen for you\./)).toBeInTheDocument();
  });

  it('without a programme no rule is fetched', () => {
    renderHarness({ programmeId: null, regulator: REGULATOR });
    expect(screen.getByText('Choose the programme first.')).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });
});
