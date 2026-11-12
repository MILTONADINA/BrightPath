/**
 * features/feature-62 FR-006 row test (BP-BLUEPRINT-0498-001): a unit bound to
 * a vocabulary version the school does not list is never re-labelled with
 * another accreditor's version; recorded assessment evidence is shown
 * verbatim and missing evidence stays "Missing evidence", never a pass label.
 * Written, not run (owner order 2026-11-10).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const ORG = '22222222-2222-4222-8222-222222222222';
const get = vi.fn();
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get: (...a: unknown[]) => get(...a) } }));

import { AccreditorVocabulariesPanel, UnitVocabularyCell } from './competency-vocabulary-binding';
import { EvidenceText } from './competency-certification-panel';

const wrap = (node: ReactNode) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      {node}
    </QueryClientProvider>,
  );

const version = {
  id: 'aaaaaaaa-0000-4000-8000-000000000003',
  organization_id: ORG,
  version_no: 3,
  supersedes_id: null,
  source_document_ref: 'reviewed-source',
  created_at: '2026-11-12T00:00:00.000Z',
  accreditor_id: 'acc-a',
  accreditor_name: 'Accreditor A',
  competencies: [],
  result_terms: [{ term: 'met', label: 'Met' }],
};

beforeEach(() => get.mockReset());

describe('FR-006 competency vocabulary binding', () => {
  it('an unknown bound version is shown as unavailable, not replaced by another version', () => {
    wrap(
      <UnitVocabularyCell
        unit={{ accreditor_vocabulary_version_id: 'ffffffff-0000-4000-8000-00000000000f' }}
        versions={[version]}
        loading={false}
      />,
    );
    expect(screen.getByText('Vocabulary version not available at this school')).toBeInTheDocument();
    expect(screen.queryByText(/Accreditor A/)).not.toBeInTheDocument();
  });

  it('an empty vocabulary list assumes nothing', async () => {
    get.mockResolvedValueOnce({ data: { items: [], next_cursor: null } });
    wrap(<AccreditorVocabulariesPanel organizationId={ORG} />);
    expect(
      await screen.findByText('No accreditor vocabulary has been entered for this school yet. Nothing is assumed.'),
    ).toBeInTheDocument();
  });

  it('without a school no vocabulary is requested', () => {
    wrap(<AccreditorVocabulariesPanel organizationId={null} />);
    expect(screen.getByText(/Choose a school first/)).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });

  it('missing evidence is never translated into a result label', () => {
    const { rerender } = wrap(<EvidenceText value={null} />);
    expect(screen.getByText('Missing evidence')).toBeInTheDocument();
    rerender(<EvidenceText value={undefined} />);
    expect(screen.getByText('Missing evidence')).toBeInTheDocument();
    rerender(<EvidenceText value="not_yet_competent" />);
    expect(screen.getByText('Recorded: not yet competent')).toBeInTheDocument();
    expect(screen.queryByText(/pass/i)).not.toBeInTheDocument();
  });
});
