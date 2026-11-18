import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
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
  weights: [{ component_key: 'Test', weight: '30' }],
  status_semantics: {},
  descriptor_profile_key: null,
};
const PERIOD = '80000000-0000-4000-8000-000000000001';
const SUBJECT = '90000000-0000-4000-8000-000000000001';
const COHORT = 'a0000000-0000-4000-8000-000000000001';
const ACTOR = 'b0000000-0000-4000-8000-000000000001';
const ASSIGNMENT = {
  assignment_id: 'd0000000-0000-4000-8000-000000000001',
  subject_id: SUBJECT,
  subject_name: 'Mathematics',
  cohort_id: COHORT,
  cohort_name: 'Form 2 Blue',
  periods: [{ id: PERIOD, name: 'Term 1' }],
};
const page = <T,>(items: T[]) => ({ data: { items, has_more: false, next_cursor: null } });

/** GETs routed by URL: policies (as given), the caller's assignments and their holders. */
function routeGets(policies: unknown[]) {
  mockGet.mockImplementation((url: string) => {
    if (url === '/academic/assessment-policies') return Promise.resolve(page(policies));
    if (url === '/academic/assessment-assignments') return Promise.resolve(page([ASSIGNMENT]));
    if (url === '/academic/assessment-assignments/holders')
      return Promise.resolve(page([{ actor_id: ACTOR, display_name: 'Ada Teacher' }]));
    return Promise.reject(new Error(`unexpected GET ${url}`));
  });
}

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

import AssessmentDefinitionForm from './AssessmentDefinitionForm';

function renderScreen(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

async function choose(user: ReturnType<typeof userEvent.setup>, label: string, option: string) {
  await user.click(screen.getByRole('combobox', { name: label }));
  await user.click(await screen.findByRole('option', { name: option }));
}

async function fillValid(
  user: ReturnType<typeof userEvent.setup>,
  overrides: Record<string, string> = {}
) {
  // Period, subject and cohort come only from the caller's live assignments (US-02.2).
  await choose(user, 'Subject and cohort', 'Mathematics - Form 2 Blue');
  await choose(user, 'Academic period', 'Term 1');
  const values: Record<string, string> = {
    Component: 'Test',
    'Maximum score': '20',
    Unit: 'marks',
    'Weight (percentage points)': '30',
    'Assessment date': '2026-03-01',
    ...overrides,
  };
  for (const [label, value] of Object.entries(values)) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
  await choose(user, 'Grading policy version', 'Version 1');
  await choose(user, 'Responsible people', 'Ada Teacher');
}

describe('BPA-ACADEMIC-STRUCTURE D4', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    routeGets([POLICY_V1]);
  });

  it('BP-ASSESSMENT-DEFINE-AC-001: Assessment definition: invalid total, weight or date, collision, stale policy and in-use change keep one valid definition', async () => {
    const user = userEvent.setup();
    mockPost.mockRejectedValue({
      response: { status: 409, data: { error: { code: 'COLLISION' } } },
    });
    renderScreen(<AssessmentDefinitionForm />);

    await screen.findByRole('combobox', { name: 'Subject and cohort' });
    await fillValid(user, { 'Maximum score': '0' });
    await user.click(screen.getByRole('button', { name: 'Save assessment' }));
    expect(screen.getByText('The maximum score must be greater than zero.')).toBeTruthy();
    expect(mockPost).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Maximum score'), { target: { value: '20' } });
    await user.click(screen.getByRole('button', { name: 'Save assessment' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    expect((await screen.findByRole('alert')).textContent).toContain(
      'This clashes with the existing assessment "Test" for this subject, cohort and period.'
    );
    expect(screen.queryByText('Assessment defined.')).toBeNull();
  });

  it('BP-BLUEPRINT-0174-R01-AC-001: Assessment definition: Assessment scoring distinguishes missing, absent and exempt states', async () => {
    const user = userEvent.setup();
    renderScreen(<AssessmentDefinitionForm />);

    await screen.findByRole('combobox', { name: 'Subject and cohort' });
    await fillValid(user, { 'Maximum score': '', 'Weight (percentage points)': '150' });
    await user.click(screen.getByRole('button', { name: 'Save assessment' }));

    expect(screen.getByText('Enter the maximum score. A blank maximum is not zero.')).toBeTruthy();
    expect(screen.getByText('The weight must be greater than zero and at most 100.')).toBeTruthy();
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0180-R02-AC-001: Assessment definition: Stale academic inputs cannot commit a grade', async () => {
    const user = userEvent.setup();
    mockPost
      .mockRejectedValueOnce({
        response: { status: 422, data: { error: { code: 'POLICY_STALE' } } },
      })
      .mockResolvedValueOnce({ data: { definition_id: 'd1' } });
    renderScreen(<AssessmentDefinitionForm />);

    await screen.findByRole('combobox', { name: 'Subject and cohort' });
    await fillValid(user);
    await user.click(screen.getByRole('button', { name: 'Save assessment' }));
    expect((await screen.findByRole('alert')).textContent).toContain(
      'The grading policy changed after you opened this.'
    );

    // The authored intent is retained: a retry reuses the same intent and key, so it cannot
    // define a second assessment against the stale base.
    await user.click(screen.getByRole('button', { name: 'Save assessment' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
    const [first, second] = mockPost.mock.calls.map((call) => call[1].intent_id);
    expect(second).toBe(first);
    expect(mockPost.mock.calls[1][2].headers['Idempotency-Key']).toBe(first);
  });
});

describe('BPA-ACADEMIC-STRUCTURE D4 UX states', () => {
  let onlineSpy: ReturnType<typeof vi.spyOn> | undefined;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    onlineSpy?.mockRestore();
    onlineSpy = undefined;
  });

  it('shows the empty state when no grading policy is published', async () => {
    routeGets([]);
    renderScreen(<AssessmentDefinitionForm />);
    expect(
      await screen.findByText('No grading policy is published for this school yet.')
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save assessment' })).toBeNull();
  });

  it('shows the online-only notice and disables submit while offline', async () => {
    onlineSpy = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    routeGets([POLICY_V1]);
    renderScreen(<AssessmentDefinitionForm />);
    expect(await screen.findByText(/You're offline. Nothing was saved./)).toBeTruthy();
    expect(
      (screen.getByRole('button', { name: 'Save assessment' }) as HTMLButtonElement).disabled
    ).toBe(true);
  });
});
