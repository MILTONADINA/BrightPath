import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';

const ORG = '70000000-0000-4000-8000-000000000001';
const POLICY_V1 = {
  id: '50000000-0000-4000-8000-000000000001',
  organization_id: ORG,
  version: 1,
  effective_from: '2026-01-01',
  effective_to: null,
  rounding_policy: 'HALF_UP_2DP',
  required_total: '100',
  weights: [
    { component_key: 'Test', weight: '30' },
    { component_key: 'Exam', weight: '70' },
  ],
  status_semantics: {},
  descriptor_profile_key: null,
};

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
// Publication receipts have their own transport-driven suite beside the section.
vi.mock('@/components/academic-publication-policy/PublicationPolicySection', () => ({
  PublicationPolicySection: ({ organizationId }: { organizationId: string }) =>
    <div data-testid="publication-policy-section">Publication policy for {organizationId}</div>,
}));

import AssessmentPolicyManager from './AssessmentPolicyManager';

function renderScreen(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

async function pickStatuses(user: ReturnType<typeof userEvent.setup>) {
  for (const label of ['Absent work', 'Exempt work', 'Accommodated work', 'Not assessed work']) {
    await user.click(screen.getByRole('combobox', { name: label }));
    await user.click(screen.getByRole('option', { name: 'Excluded from the total' }));
  }
}

async function fillFirstVersion(user: ReturnType<typeof userEvent.setup>) {
  fireEvent.change(screen.getByLabelText('Effective from'), { target: { value: '2026-01-01' } });
  // FR-007: no rounding rule is preselected; the school's policy chooses it.
  await user.click(screen.getByRole('combobox', { name: 'Rounding policy' }));
  await user.click(screen.getByRole('option', { name: 'HALF_UP_2DP' }));
  fireEvent.change(screen.getByLabelText('Required weight total'), { target: { value: '100' } });
  fireEvent.change(screen.getByLabelText('Component 1'), { target: { value: 'Test' } });
  fireEvent.change(screen.getByLabelText('Weight 1 (percentage points)'), {
    target: { value: '30' },
  });
  await user.click(screen.getByRole('button', { name: 'Add component' }));
  fireEvent.change(screen.getByLabelText('Component 2'), { target: { value: 'Exam' } });
  fireEvent.change(screen.getByLabelText('Weight 2 (percentage points)'), {
    target: { value: '70' },
  });
}

describe('BPA-ACADEMIC-STRUCTURE D4', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: { items: [], has_more: false, next_cursor: null } });
  });

  it('BP-ASSESSMENT-POLICY-AC-001: Assessment policy: invalid weights, float error, changed scale and in-use supersession keep the exact prior interpretation', async () => {
    const user = userEvent.setup();
    mockGet.mockResolvedValue({ data: { items: [POLICY_V1], has_more: false, next_cursor: null } });
    mockPost.mockRejectedValue({
      response: { status: 422, data: { error: { code: 'WEIGHTS_OVERLAP' } } },
    });
    renderScreen(<AssessmentPolicyManager />);

    await screen.findByRole('table', { name: 'Grading policy versions' });
    expect(screen.getByTestId('publication-policy-section')).toHaveTextContent(ORG);
    fireEvent.change(screen.getByLabelText('Effective from'), { target: { value: '2026-02-01' } });
    // FR-007: rounding is not preselected; the school's written policy must choose it.
    await user.click(screen.getByRole('combobox', { name: 'Rounding policy' }));
    await user.click(screen.getByRole('option', { name: 'HALF_UP_2DP' }));
    fireEvent.change(screen.getByLabelText('Required weight total'), { target: { value: '100' } });
    fireEvent.change(screen.getByLabelText('Component 1'), { target: { value: 'Test' } });
    fireEvent.change(screen.getByLabelText('Weight 1 (percentage points)'), {
      target: { value: '0.1+0.2' },
    });
    await pickStatuses(user);
    await user.click(screen.getByRole('button', { name: 'Review new version' }));
    expect(mockPost).not.toHaveBeenCalled();
    expect(screen.getByText('Enter the weight as a plain decimal number.')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Weight 1 (percentage points)'), {
      target: { value: '30' },
    });
    await user.click(screen.getByRole('button', { name: 'Review new version' }));
    await user.click(await screen.findByRole('button', { name: 'Publish new version' }));

    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    const [url, body, config] = mockPost.mock.calls[0];
    expect(url).toBe(`/academic/assessment-policies/${POLICY_V1.id}/supersede`);
    expect(body.base_version).toBe(1);
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect((await screen.findByRole('alert')).textContent).toContain(
      'These weights overlap or leave gaps.'
    );
    expect(screen.queryByText('Grading policy saved.')).toBeNull();
  });

  it('BP-BLUEPRINT-0174-R02-AC-001: Assessment policy: Assessment scoring distinguishes missing, absent and exempt states', async () => {
    const user = userEvent.setup();
    renderScreen(<AssessmentPolicyManager />);

    await screen.findByText(/No policy published/);
    await fillFirstVersion(user);
    await user.click(screen.getByRole('button', { name: 'Publish policy' }));

    expect(mockPost).not.toHaveBeenCalled();
    expect(screen.getAllByText(/Not entered is not zero/).length).toBeGreaterThanOrEqual(4);
  });

  it('BP-BLUEPRINT-0175-R01-AC-001: Assessment policy: Grade arithmetic retains exact source, weights and rounding', async () => {
    const user = userEvent.setup();
    mockPost.mockResolvedValue({ data: POLICY_V1 });
    renderScreen(<AssessmentPolicyManager />);

    await screen.findByText(/No policy published/);
    await fillFirstVersion(user);
    await pickStatuses(user);
    await user.click(screen.getByRole('button', { name: 'Publish policy' }));

    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    const [url, body] = mockPost.mock.calls[0];
    expect(url).toBe('/academic/assessment-policies');
    expect(body.required_total).toBe('100');
    expect(body.rounding_policy).toBe('HALF_UP_2DP');
    expect(body.weights).toEqual([
      { component_key: 'Test', weight: '30' },
      { component_key: 'Exam', weight: '70' },
    ]);
    expect(typeof body.weights[0].weight).toBe('string');
    expect(body.status_semantics).toEqual({
      absent: 'EXCLUDED',
      exempt: 'EXCLUDED',
      accommodated: 'EXCLUDED',
      not_assessed: 'EXCLUDED',
    });
  });
});
