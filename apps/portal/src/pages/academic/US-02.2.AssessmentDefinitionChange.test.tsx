import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';

/**
 * US-02.2 (BP-ASSESSMENT-DEFINE-001): pickers limited to live assignments, the no-assignment empty
 * state, responsible actors, the change flow (base_version, in-use confirmation), the stale-base
 * conflict dialog with the retained authored intent, the collision naming the clashing definition,
 * the read-only version history and the offline notice.
 */

const ORG = '70000000-0000-4000-8000-000000000001';
const PERIOD = '80000000-0000-4000-8000-000000000001';
const SUBJECT = '90000000-0000-4000-8000-000000000001';
const COHORT = 'a0000000-0000-4000-8000-000000000001';
const ACTOR = 'b0000000-0000-4000-8000-000000000001';
const DEF = 'c0000000-0000-4000-8000-000000000001';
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
const ASSIGNMENT = {
  assignment_id: 'd0000000-0000-4000-8000-000000000001',
  subject_id: SUBJECT,
  subject_name: 'Mathematics',
  cohort_id: COHORT,
  cohort_name: 'Form 2 Blue',
  periods: [{ id: PERIOD, name: 'Term 1' }],
};
const DEFINITION = {
  definition_id: DEF,
  organization_id: ORG,
  period_id: PERIOD,
  subject_id: SUBJECT,
  cohort_id: COHORT,
  component_key: 'Test',
  version: 1,
  supersedes_version: null,
  policy_version_id: POLICY_V1.id,
  max_score: '20.5000',
  unit: 'marks',
  weight: '30.0000',
  assessment_date: '2026-03-01',
  responsible_actor_ids: [ACTOR],
  in_use: true,
};

const page = <T,>(items: T[]) => ({ data: { items, has_more: false, next_cursor: null } });

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPut = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    put: (...args: unknown[]) => mockPut(...args),
  },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => ORG }),
}));

import AssessmentDefinitionsPage from './AssessmentDefinitionsPage';

function routeGets(overrides: Record<string, () => unknown> = {}) {
  mockGet.mockImplementation((url: string) => {
    if (overrides[url]) return overrides[url]();
    if (url === '/academic/assessment-policies') return Promise.resolve(page([POLICY_V1]));
    if (url === '/academic/assessment-assignments') return Promise.resolve(page([ASSIGNMENT]));
    if (url === '/academic/assessment-assignments/holders')
      return Promise.resolve(page([{ actor_id: ACTOR, display_name: 'Ada Teacher' }]));
    if (url === '/academic/assessments') return Promise.resolve(page([DEFINITION]));
    if (url === `/academic/assessments/${DEF}/versions`) return Promise.resolve(page([DEFINITION]));
    return Promise.reject(new Error(`unexpected GET ${url}`));
  });
}

function renderScreen(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

async function choose(user: ReturnType<typeof userEvent.setup>, label: string, option: string) {
  await user.click(await screen.findByRole('combobox', { name: label }));
  await user.click(await screen.findByRole('option', { name: option }));
}

async function openChange(user: ReturnType<typeof userEvent.setup>) {
  await choose(user, 'Show assessments for period', 'Term 1');
  await user.click(await screen.findByRole('button', { name: 'Change Test' }));
  return screen.findByRole('dialog', { name: /Change Test/ });
}

describe('US-02.2: define or supersede an assessment', () => {
  let onlineSpy: ReturnType<typeof vi.spyOn> | undefined;
  beforeEach(() => {
    vi.clearAllMocks();
    routeGets();
  });
  afterEach(() => {
    onlineSpy?.mockRestore();
    onlineSpy = undefined;
  });

  it('US-02.2: with no live assignment the empty state shows and no form field renders', async () => {
    routeGets({ '/academic/assessment-assignments': () => Promise.resolve(page([])) });
    renderScreen(<AssessmentDefinitionsPage />);
    expect(
      await screen.findByText('You have no subject and cohort assignment for the current period.')
    ).toBeTruthy();
    expect(screen.queryByRole('combobox', { name: 'Subject and cohort' })).toBeNull();
    expect(screen.queryByLabelText('Maximum score')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Save assessment' })).toBeNull();
  });

  it('US-02.2: pickers offer only the live assignments and the POST carries responsible actors', async () => {
    const user = userEvent.setup();
    mockPost.mockResolvedValue({ data: DEFINITION });
    renderScreen(<AssessmentDefinitionsPage />);
    await user.click(await screen.findByRole('combobox', { name: 'Subject and cohort' }));
    const options = await screen.findAllByRole('option');
    expect(options.map((o) => o.textContent)).toEqual(['Mathematics - Form 2 Blue']);
    await user.click(options[0]);
    await choose(user, 'Academic period', 'Term 1');
    fireEvent.change(screen.getByLabelText('Component'), { target: { value: 'Test' } });
    await choose(user, 'Grading policy version', 'Version 1');
    fireEvent.change(screen.getByLabelText('Maximum score'), { target: { value: '20.5' } });
    fireEvent.change(screen.getByLabelText('Unit'), { target: { value: 'marks' } });
    fireEvent.change(screen.getByLabelText('Weight (percentage points)'), { target: { value: '30' } });
    fireEvent.change(screen.getByLabelText('Assessment date'), { target: { value: '2026-03-01' } });
    await choose(user, 'Responsible people', 'Ada Teacher');
    await user.click(screen.getByRole('button', { name: 'Save assessment' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    const [url, body, config] = mockPost.mock.calls[0];
    expect(url).toBe('/academic/assessments');
    expect(body).toMatchObject({
      subject_id: SUBJECT,
      cohort_id: COHORT,
      period_id: PERIOD,
      max_score: '20.5',
      responsible_actor_ids: [ACTOR],
    });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('US-02.2: a define without a responsible person is refused client-side', async () => {
    const user = userEvent.setup();
    renderScreen(<AssessmentDefinitionsPage />);
    await choose(user, 'Subject and cohort', 'Mathematics - Form 2 Blue');
    await user.click(screen.getByRole('button', { name: 'Save assessment' }));
    expect(screen.getByText('Choose at least one responsible person.')).toBeTruthy();
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('US-02.2: the list shows exact decimal strings and the change PUT carries base_version after the in-use confirmation', async () => {
    const user = userEvent.setup();
    mockPut.mockResolvedValue({ data: { ...DEFINITION, version: 2, in_use: true } });
    renderScreen(<AssessmentDefinitionsPage />);
    const dialog = await openChange(user);
    expect(screen.getAllByText(/20\.5000/).length).toBeGreaterThan(0);
    fireEvent.change(within(dialog).getByLabelText('Weight (percentage points)'), {
      target: { value: '35' },
    });
    await user.click(within(dialog).getByRole('button', { name: 'Review change' }));
    expect(
      within(dialog).getByText('Grades exist. Saving creates version 2; existing grades keep version 1.')
    ).toBeTruthy();
    await user.click(within(dialog).getByRole('button', { name: 'Save version 2' }));
    await waitFor(() => expect(mockPut).toHaveBeenCalledTimes(1));
    const [url, body] = mockPut.mock.calls[0];
    expect(url).toBe(`/academic/assessments/${DEF}`);
    expect(body).toMatchObject({ base_version: 1, weight: '35', component_key: 'Test' });
    expect(await screen.findByText('Saved as version 2. Existing grades keep version 1.')).toBeTruthy();
  });

  it('US-02.2: a stale base opens the conflict dialog with the authored intent beside the current version', async () => {
    const user = userEvent.setup();
    mockPut.mockRejectedValue({
      response: {
        status: 409,
        data: {
          error: {
            code: 'STALE_BASE_VERSION',
            details: {
              written: false,
              authored_intent: { fields: { base_version: 1, weight: '35' } },
              current_version: {
                kind: 'ASSESSMENT_DEFINITION_VERSION',
                value: { ...DEFINITION, version: 2, weight: '40.0000' },
              },
            },
          },
        },
      },
    });
    renderScreen(<AssessmentDefinitionsPage />);
    const dialog = await openChange(user);
    fireEvent.change(within(dialog).getByLabelText('Weight (percentage points)'), {
      target: { value: '35' },
    });
    await user.click(within(dialog).getByRole('button', { name: 'Review change' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save version 2' }));
    const conflict = await screen.findByRole('dialog', {
      name: 'This assessment changed since you opened it',
    });
    expect(within(conflict).getByText('Your change')).toBeTruthy();
    expect(within(conflict).getByText('Current version')).toBeTruthy();
    expect(within(conflict).getByText('Weight (percentage points): 35')).toBeTruthy();
    expect(within(conflict).getByText('Weight (percentage points): 40.0000')).toBeTruthy();
  });

  it('US-02.2: a collision names the clashing definition', async () => {
    const user = userEvent.setup();
    mockPut.mockRejectedValue({
      response: {
        status: 409,
        data: {
          error: {
            code: 'COLLISION',
            details: { clashing_definition: { component_key: 'Midterm', version: 3 } },
          },
        },
      },
    });
    renderScreen(<AssessmentDefinitionsPage />);
    const dialog = await openChange(user);
    await user.click(within(dialog).getByRole('button', { name: 'Review change' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save version 2' }));
    expect((await within(dialog).findByRole('alert')).textContent).toContain(
      'This clashes with the existing assessment "Midterm" (version 3)'
    );
  });

  it('US-02.2: version history is read-only with the single-version empty state, and errors offer retry', async () => {
    const user = userEvent.setup();
    renderScreen(<AssessmentDefinitionsPage />);
    await choose(user, 'Show assessments for period', 'Term 1');
    await user.click(await screen.findByRole('button', { name: 'History of Test' }));
    const history = await screen.findByRole('dialog', { name: 'Version history: Test' });
    expect(await within(history).findByText('Only one version exists')).toBeTruthy();
    expect(within(history).queryByRole('textbox')).toBeNull();

    routeGets({
      [`/academic/assessments/${DEF}/versions`]: () =>
        Promise.reject({ response: { status: 500 } }),
    });
    await user.click(within(history).getByRole('button', { name: 'Close' }));
    await user.click(screen.getByRole('button', { name: 'History of Test' }));
    const failed = await screen.findByRole('dialog', { name: 'Version history: Test' });
    expect(await within(failed).findByRole('button', { name: 'Retry' })).toBeTruthy();
  });

  it('US-02.2: offline shows the online-only notice and disables submit', async () => {
    onlineSpy = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    renderScreen(<AssessmentDefinitionsPage />);
    expect(await screen.findByText(/You're offline. Nothing was saved./)).toBeTruthy();
    expect(
      (screen.getByRole('button', { name: 'Save assessment' }) as HTMLButtonElement).disabled
    ).toBe(true);
  });
});
