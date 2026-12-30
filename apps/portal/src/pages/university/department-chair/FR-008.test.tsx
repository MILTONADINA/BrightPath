/**
 * features/feature-62 FR-008 row test (BP-BLUEPRINT-0500-001): with no
 * curriculum rule version the panel shows no duration, credit or grade value
 * at all (example values are never fallback defaults); a missing or malformed
 * programme id fetches nothing; the governing version is the highest one.
 * Written, not run (owner order 2026-11-10).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const ORG = '22222222-2222-4222-8222-222222222222';
const PROGRAMME = '66666666-6666-4666-8666-666666666666';
const get = vi.fn();
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get: (...a: unknown[]) => get(...a) } }));

import { ProgrammeCurriculumRulePanel } from './ProgrammeCurriculumRulePanel';
import { currentCurriculumRule } from './ProgrammeCurriculumRulePanel.helpers';
import type { CurriculumRuleVersion } from '../../tvet/authority-rules/authorityRulesApi';

const wrap = (node: ReactNode) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      {node}
    </QueryClientProvider>,
  );

beforeEach(() => get.mockReset());

describe('FR-008 programme curriculum rule', () => {
  it('a programme with no rule version shows no assumed value', async () => {
    get.mockResolvedValueOnce({ data: { items: [], next_cursor: null } });
    wrap(<ProgrammeCurriculumRulePanel organizationId={ORG} programmeId={PROGRAMME} />);
    expect(await screen.findByTestId('curriculum-rule-missing')).toBeInTheDocument();
    expect(screen.queryByTestId('current-curriculum-rule')).not.toBeInTheDocument();
    expect(screen.queryByText(/\d+\s+(months|years|weeks|hours|credits)/i)).not.toBeInTheDocument();
  });

  it('a missing or malformed programme id requests nothing', () => {
    const { unmount } = wrap(<ProgrammeCurriculumRulePanel organizationId={ORG} programmeId={null} />);
    expect(screen.getByText(/No example rule is shown/)).toBeInTheDocument();
    unmount();
    wrap(<ProgrammeCurriculumRulePanel organizationId={ORG} programmeId="not-a-uuid" />);
    expect(screen.getByText(/No example rule is shown/)).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });

  it('a refused read is shown by its error code', async () => {
    get.mockRejectedValueOnce({ response: { status: 403, data: { code: 'INSTITUTION.RULES_CAPABILITY.REQUIRED' } } });
    wrap(<ProgrammeCurriculumRulePanel organizationId={ORG} programmeId={PROGRAMME} />);
    expect(await screen.findByText('You do not have access to these rules at this school.')).toBeInTheDocument();
  });

  it('the highest version governs regardless of list order', () => {
    const v = (no: number) => ({ version_no: no, id: `v${no}` }) as unknown as CurriculumRuleVersion;
    expect(currentCurriculumRule([v(2), v(5), v(3)])?.id).toBe('v5');
    expect(currentCurriculumRule([])).toBeNull();
  });
});
