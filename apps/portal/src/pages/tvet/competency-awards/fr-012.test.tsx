/**
 * FR-012 (BP-BLUEPRINT-0616-001): award eligibility is evaluated from the
 * exact approved rule version; with no rule in force the result is "no rule";
 * nothing is issued automatically.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => ORG }),
}));

import CompetencyAwardsPage from './CompetencyAwardsPage';
import {
  ORG,
  PROGRAM,
  RULE_ID,
  STUDENT,
  refusal,
  renderWithClient,
} from '../competency-attempts/competency-test-fixtures';

function serve(eligibility: unknown, decisions: unknown = { data: [], page: 1, limit: 100, total: 0 }) {
  mockGet.mockImplementation((url: string) => {
    if (url.endsWith('/awards/eligibility')) {
      return eligibility instanceof Error ? Promise.reject(eligibility) : Promise.resolve({ data: eligibility });
    }
    if (url.endsWith('/awards/decisions')) return Promise.resolve({ data: decisions });
    return Promise.reject(new Error(`unexpected ${url}`));
  });
}

function renderPage() {
  return renderWithClient(
    <MemoryRouter initialEntries={[`/tvet/competency-awards?studentId=${STUDENT}&programId=${PROGRAM}`]}>
      <CompetencyAwardsPage />
    </MemoryRouter>,
  );
}

describe('FR-012 award eligibility', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
  });

  it('reads eligibility scoped to the school and programme', async () => {
    serve({ result: 'no_rule' });
    renderPage();
    await waitFor(() => expect(mockGet).toHaveBeenCalled());
    const call = mockGet.mock.calls.find(([url]) => String(url).endsWith('/awards/eligibility'));
    expect(call?.[0]).toBe(`/tvet/students/${STUDENT}/awards/eligibility`);
    expect(call?.[1]).toEqual({ params: { organization_id: ORG, program_id: PROGRAM } });
  });

  it('shows "No award rule in force", disables Record decision and posts nothing', async () => {
    serve({ result: 'no_rule' });
    renderPage();
    expect(await screen.findByText('No award rule in force')).toBeInTheDocument();
    expect(screen.getByText(/No award or certificate is issued automatically/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Record decision' })).toBeDisabled();
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('shows "Eligible under rule <version>" and that eligible is not awarded', async () => {
    serve({
      result: 'eligible',
      ruleVersionId: RULE_ID,
      requiredUnitKeys: ['WELD-01', 'WELD-02'],
      unmetUnitKeys: [],
      evidenceOutcomeIds: ['o1', 'o2'],
    });
    renderPage();
    expect(await screen.findByText(`Eligible under rule ${RULE_ID.slice(0, 8)}`)).toBeInTheDocument();
    expect(screen.getByText(/Eligible is not awarded/i)).toBeInTheDocument();
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('names unmet competencies without calling them failures', async () => {
    serve({
      result: 'not_eligible',
      ruleVersionId: RULE_ID,
      requiredUnitKeys: ['WELD-01', 'WELD-02'],
      unmetUnitKeys: ['WELD-02'],
      evidenceOutcomeIds: ['o1'],
    });
    renderPage();
    expect(await screen.findByText(`Not yet eligible under rule ${RULE_ID.slice(0, 8)}`)).toBeInTheDocument();
    expect(screen.getByText('Not yet established: WELD-02')).toBeInTheDocument();
    expect(screen.queryByText(/fail/i)).toBeNull();
  });

  it('shows the denied state when the eligibility read is not granted', async () => {
    serve(refusal(403, 'COMPETENCY.CAPABILITY_NOT_GRANTED', { operation: 'tvet.competency.award.eligibility.read' }));
    renderPage();
    expect(await screen.findByText('You do not have permission to do this.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Record decision' })).toBeNull();
  });

  it('shows an error with retry when eligibility cannot be loaded', async () => {
    serve(refusal(500, 'INTERNAL'));
    renderPage();
    expect(await screen.findByText('Eligibility could not be loaded.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });
});
