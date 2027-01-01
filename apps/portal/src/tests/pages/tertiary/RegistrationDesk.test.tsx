import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { backendApi } from '@/lib/api/backend-api-client';
import { registerStepUpHandler } from '@/lib/web-session/step-up-broker';
import { NAV_OPERATION_BINDINGS } from '@/components/navigation/capability-projection/navOperationBindings';
import { addBoundScreenNavItems } from '@/hooks/useRoleNavigation/nav-bound-screens';
import CourseRegistration from '@/pages/tertiary/CourseRegistration';

const admitted = vi.hoisted(() => ({ ids: new Set<string>() }));

vi.mock('@/lib/web-session/session-mode', async (actual) => ({
  ...(await actual<typeof import('@/lib/web-session/session-mode')>()),
  isBffSessionMode: () => true,
}));
vi.mock('@/lib/api/auth/web-session', async (actual) => ({
  ...(await actual<typeof import('@/lib/api/auth/web-session')>()),
  currentCsrfToken: () => 'test-token-1',
}));
vi.mock('@/pages/academic/enrolment/useActingSchool', () => ({
  useActingSchool: () => ({ organizationId: 'school', personId: 'holder', ownGrants: {} }),
}));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useIsOperationAdmitted: (id: string) => admitted.ids.has(id),
}));

// The list everyone else sees is another screen with its own tests.
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'other' } }) }));
vi.mock('@/hooks/queries/useTertiaryTVET', () => ({
  useCourseOfferings: () => ({ data: [], isLoading: false, error: null }),
}));
vi.mock('@/hooks/useCourseCredits', () => ({
  useStudentEnrollments: () => ({ data: [], isLoading: false, error: null }),
}));

const original = backendApi.defaults.adapter;
const sent: InternalAxiosRequestConfig[] = [];
let submitReplies: ('step-up' | 'lost' | 'closed' | 'ok')[] = [];

const reply = (config: InternalAxiosRequestConfig, data: unknown) => ({
  config,
  statusText: '',
  headers: { 'content-type': 'application/json' },
  status: 200,
  data: { success: true, data },
});
const refuse = (config: InternalAxiosRequestConfig, status: number, code: string) =>
  new AxiosError(code, 'ERR_BAD_REQUEST', config, null, {
    ...reply(config, null),
    status,
    data: { error: { code } },
  });

const CHOICES: Record<string, object[]> = {
  learners: [{ id: 'learner', label: 'U-1 · Ada Learner' }],
  'academic-years': [{ id: 'year', label: '2026' }],
  offerings: [
    { id: 'off-a', label: 'MTH201 · semester 1', semester: 1 },
    { id: 'off-b', label: 'PHY101 · semester 2', semester: 2 },
  ],
};

beforeEach(() => {
  sent.length = 0;
  admitted.ids = new Set(['TERTIARY_REGISTRATION_SUBMIT']);
  backendApi.defaults.adapter = async (config) => {
    if (config.method === 'get') {
      expect(config.params.schoolId).toBe('school');
      return reply(config, { items: CHOICES[config.params.kind], page: 1, hasMore: false });
    }
    if (config.url?.endsWith('/evaluate')) {
      return reply(config, {
        eligible: true,
        membership_version: 3,
        validated_versions: { catalogue: 1, achievement: 0, timetable: 1 },
        offerings: [{ offering_id: 'off-a', failing: [] }],
      });
    }
    sent.push(config);
    const next = submitReplies.shift() ?? 'ok';
    if (next === 'step-up') throw refuse(config, 403, 'SECURITY.STEP_UP.REQUIRED');
    if (next === 'lost') throw new AxiosError('network', 'ERR_NETWORK', config);
    if (next === 'closed') throw refuse(config, 422, 'REGISTRATION_WINDOW_CLOSED');
    return reply(config, {
      status: 'committed',
      aggregate_id: 'aggregate-1',
      complete: true,
      course_outcomes: [{ offering_id: 'off-a', outcome: 'committed', reason: null }],
    });
  };
});
afterEach(() => {
  backendApi.defaults.adapter = original;
});

const mount = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CourseRegistration />
    </QueryClientProvider>
  );

async function chooseAndCheck() {
  fireEvent.click(await screen.findByRole('radio', { name: /Ada Learner/ }));
  fireEvent.click(await screen.findByRole('radio', { name: /2026/ }));
  fireEvent.click(await screen.findByRole('checkbox', { name: /MTH201/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Check eligibility' }));
  await screen.findByText('Eligible. Nothing is saved yet.');
}
const register = () => fireEvent.click(screen.getByRole('button', { name: 'Register' }));
const bodies = () => sent.map((c) => JSON.parse(String(c.data)) as Record<string, unknown>);

describe('J071 registration screen', () => {
  it('is reached from the menu by the submit grant', () => {
    expect(NAV_OPERATION_BINDINGS['/tertiary/registration']).toBe('TERTIARY_REGISTRATION_SUBMIT');
    const offered: string[] = [];
    addBoundScreenNavItems(
      (item) => offered.push(item.href),
      () => true
    );
    expect(offered).toContain('/tertiary/registration');
  });

  it('AC3 saves a registration picked from lists, one intent through the second factor', async () => {
    const confirm = vi.fn(async () => true);
    const unregister = registerStepUpHandler(confirm);
    submitReplies = ['step-up', 'ok'];
    try {
      mount();
      await chooseAndCheck();
      expect(screen.getByRole('checkbox', { name: /PHY101/ })).toHaveAttribute(
        'aria-disabled',
        'true'
      );
      register();
      await screen.findByText('Registration saved');
      expect(screen.getByText('Reference aggregate-1')).toBeInTheDocument();
      expect(confirm).toHaveBeenCalledTimes(1);
      expect(sent).toHaveLength(2);
      expect(bodies()[1]).toEqual(bodies()[0]);
      expect(bodies()[0]).toMatchObject({
        student_id: 'learner',
        academic_year_id: 'year',
        semester: 1,
        offering_ids: ['off-a'],
        base_version: 3,
        all_or_none: true,
      });
    } finally {
      unregister();
    }
  });

  it('sends the same request after a lost answer and an undone edit', async () => {
    submitReplies = ['lost', 'ok'];
    mount();
    await chooseAndCheck();
    register();
    await screen.findByText(/No answer arrived/);
    const toggle = screen.getByLabelText('Register all chosen courses or none');
    fireEvent.click(toggle);
    fireEvent.click(toggle);
    register();
    await screen.findByText('Registration saved');
    expect(bodies()[1]).toEqual(bodies()[0]);
  });

  it('explains a refusal and does not send the refused request again', async () => {
    submitReplies = ['closed', 'ok'];
    mount();
    await chooseAndCheck();
    register();
    await screen.findByText('The registration window is closed.');
    register();
    await waitFor(() => expect(sent).toHaveLength(2));
    expect(bodies()[1].intent_id).not.toBe(bodies()[0].intent_id);
  });

  it('is not shown to a person without the grant', () => {
    admitted.ids = new Set();
    mount();
    expect(screen.queryByRole('button', { name: 'Check eligibility' })).toBeNull();
  });
});
