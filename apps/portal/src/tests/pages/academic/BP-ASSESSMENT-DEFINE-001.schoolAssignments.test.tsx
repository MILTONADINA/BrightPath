/**
 * BP-ASSESSMENT-DEFINE-001 (feature-02 FR-002, list A row 29): the school administrator holds the
 * operation (first-school-role.catalogue.ts) but usually teaches nothing, and the caller's own
 * assignment read (GET /academic/assessment-assignments) is role-gated to teaching labels. The
 * definition pickers of a principal whose projection admits BP-ASSESSMENT-DEFINE-001 therefore
 * come from GET /academic/assessment-assignments/school (openapi.json
 * AcademicAssessmentAssignmentsController_school), and the define request names the picked
 * school-wide pair. Every other principal keeps its own assignment read.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { CapabilityProjection } from '@/components/navigation/capability-projection/capabilityProjection.types';
import { untrustedReadView } from '@/components/navigation/capability-projection/capabilityProjectionClient';

const ORG = '70000000-0000-4000-8000-000000000001';
const PERIOD = '80000000-0000-4000-8000-000000000001';
const SUBJECT = '90000000-0000-4000-8000-000000000001';
const COHORT = 'a0000000-0000-4000-8000-000000000001';
const HOLDER = 'b0000000-0000-4000-8000-000000000001';
const POLICY_V1 = {
  id: '50000000-0000-4000-8000-000000000001',
  organization_id: ORG,
  version: 1,
  effective_from: '2026-01-01',
  effective_to: null,
  rounding_policy: 'HALF_UP_2DP',
  required_total: '100',
  weights: [{ component_key: 'Test', weight: '100' }],
  status_semantics: {},
  descriptor_profile_key: null,
};
const SCHOOL_ASSIGNMENT = {
  assignment_id: 'd0000000-0000-4000-8000-000000000001',
  subject_id: SUBJECT,
  subject_name: 'Mathematics',
  cohort_id: COHORT,
  cohort_name: 'Synthetic Grade 7 A',
  periods: [{ id: PERIOD, name: 'Synthetic Term 1' }],
  holder_actor_id: HOLDER,
};
const page = <T,>(items: T[]) => ({ data: { items, has_more: false, next_cursor: null } });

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
let projection: CapabilityProjection = { status: 'loading' };
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => projection,
}));

import AssessmentDefinitionForm from '@/pages/academic/AssessmentDefinitionForm';
import { emittable } from '@/tests/support/capability-stand-in';

const ready = (ids: string[]): CapabilityProjection => ({
  status: 'ready',
  admitted: emittable(ids),
  fetchedAtMs: Date.now(),
});

function routeGets() {
  mockGet.mockImplementation((url: string) => {
    if (url === '/academic/assessment-policies') return Promise.resolve(page([POLICY_V1]));
    if (url === '/academic/assessment-assignments/school')
      return Promise.resolve(page([SCHOOL_ASSIGNMENT]));
    // The caller's own read: the administrator teaches nothing.
    if (url === '/academic/assessment-assignments') return Promise.resolve(page([]));
    if (url === '/academic/assessment-assignments/holders')
      return Promise.resolve(page([{ actor_id: HOLDER, display_name: 'Synthetic Teacher' }]));
    return Promise.reject(new Error(`unexpected GET ${url}`));
  });
}

function renderForm() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AssessmentDefinitionForm />
    </QueryClientProvider>
  );
}

const requestedPaths = () => mockGet.mock.calls.map((call) => call[0] as string);

async function choose(user: ReturnType<typeof userEvent.setup>, label: string, option: string) {
  await user.click(screen.getByRole('combobox', { name: label }));
  await user.click(await screen.findByRole('option', { name: option }));
}

describe('BP-ASSESSMENT-DEFINE-001 school administrator definition pickers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    routeGets();
  });

  it('BP-ASSESSMENT-DEFINE-001: a principal admitted to the operation picks from every live assignment of the school and defines against it', async () => {
    projection = ready(['BP-ASSESSMENT-DEFINE-001', 'BP-ASSESSMENT-POLICY-001']);
    mockPost.mockResolvedValue({ data: { definition_id: 'e0000000-0000-4000-8000-000000000001' } });
    const user = userEvent.setup();
    renderForm();

    await screen.findByRole('combobox', { name: 'Subject and cohort' });
    await choose(user, 'Subject and cohort', 'Mathematics - Synthetic Grade 7 A');
    await choose(user, 'Academic period', 'Synthetic Term 1');
    const values: Record<string, string> = {
      Component: 'Test',
      'Maximum score': '20',
      Unit: 'marks',
      'Weight (percentage points)': '100',
      'Assessment date': '2026-03-01',
    };
    for (const [label, value] of Object.entries(values)) {
      fireEvent.change(screen.getByLabelText(label), { target: { value } });
    }
    await choose(user, 'Grading policy version', 'Version 1');
    await choose(user, 'Responsible people', 'Synthetic Teacher');
    await user.click(screen.getByRole('button', { name: 'Save assessment' }));

    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    const [url, body] = mockPost.mock.calls[0];
    expect(url).toBe('/academic/assessments');
    expect(body).toMatchObject({
      organization_id: ORG,
      period_id: PERIOD,
      subject_id: SUBJECT,
      cohort_id: COHORT,
      component_key: 'Test',
      policy_version_id: POLICY_V1.id,
      max_score: '20',
      weight: '100',
      responsible_actor_ids: [HOLDER],
    });
    expect(await screen.findByText('Assessment defined.')).toBeTruthy();
    expect(requestedPaths()).toContain('/academic/assessment-assignments/school');
    expect(requestedPaths()).not.toContain('/academic/assessment-assignments');
  });

  it('BP-ASSESSMENT-DEFINE-001: without the operation in a ready projection the form reads only the caller\'s own assignments', async () => {
    projection = ready(['BP-GRADE-DRAFT-001']);
    renderForm();
    expect(
      await screen.findByText('You have no subject and cohort assignment for the current period.')
    ).toBeTruthy();
    expect(requestedPaths()).toContain('/academic/assessment-assignments');
    expect(requestedPaths()).not.toContain('/academic/assessment-assignments/school');
  });

  it('BP-ASSESSMENT-DEFINE-001: no assignment read is sent while the projection is loading, and an unavailable projection fails closed to the own read', async () => {
    projection = { status: 'loading' };
    const view = renderForm();
    await waitFor(() => expect(requestedPaths()).toContain('/academic/assessment-policies'));
    expect(requestedPaths().filter((p) => p.startsWith('/academic/assessment-assignments'))).toEqual([]);
    expect(screen.queryByRole('combobox', { name: 'Subject and cohort' })).toBeNull();
    view.unmount();

    projection = {
      status: 'unavailable',
      failure: 'no_context',
      view: untrustedReadView(),
      atMs: Date.now(),
    };
    renderForm();
    await waitFor(() => expect(requestedPaths()).toContain('/academic/assessment-assignments'));
    expect(requestedPaths()).not.toContain('/academic/assessment-assignments/school');
  });
});
