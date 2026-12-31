/**
 * US-88.8 — Offerings are published with effective staff authority, bounded
 * capacity and explicit section policy (BP-BLUEPRINT-0510/0511/0512).
 * Staff portal screen: apps/portal/src/pages/tertiary/staff/OfferingPublicationPage.tsx
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError, AxiosHeaders } from 'axios';

const auth = vi.hoisted(() => ({ roles: ['program_coordinator'] as string[], holds: ['TERTIARY_OFFERING_CREATE'], org: 'org-1' as string | null }));
const online = vi.hoisted(() => ({ value: true }));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    isLoading: false,
    hasAnyRole: (list: string[]) => list.some((r) => auth.roles.includes(r)),
    getCurrentOrganizationId: () => auth.org,
  }),
}));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({ status: 'ready', admitted: new Set(auth.holds) }),
}));
vi.mock('@/lib/api/tertiary-staff-choices', () => ({ fetchStaffChoices: vi.fn() }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));
vi.mock('@/lib/api/tertiary-staff', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api/tertiary-staff')>('@/lib/api/tertiary-staff');
  return {
    ...actual,
    publishOffering: vi.fn(),
    assignLecturer: vi.fn(),
    endLecturerAssignment: vi.fn(),
    fetchLecturerWorkload: vi.fn(),
    allocateSection: vi.fn(),
  };
});

import OfferingPublicationPage from '@/pages/tertiary/staff/OfferingPublicationPage';
import { assessCapacity } from '@/pages/tertiary/staff/offering-capacity';
import * as api from '@/lib/api/tertiary-staff';
import { fetchStaffChoices } from '@/lib/api/tertiary-staff-choices';

const ORG = '11111111-1111-4111-8111-111111111111';
const OFFERING = '22222222-2222-4222-8222-222222222222';
const STAFF = '33333333-3333-4333-8333-333333333333';

function apiError(status: number, code: string, requestId = 'req-88') {
  return new AxiosError('refused', 'ERR_BAD_REQUEST', undefined, undefined, {
    status,
    statusText: 'refused',
    data: { success: false, data: null, error: { code, message: 'server text' } },
    headers: { 'x-request-id': requestId },
    config: { headers: new AxiosHeaders() },
  });
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <OfferingPublicationPage />
    </QueryClientProvider>,
  );
}

function set(id: string, value: string) {
  const el = document.getElementById(id) as HTMLInputElement;
  fireEvent.change(el, { target: { value } });
}

/** Picks options by their visible names, as a person does. */
async function pick(id: string, ...names: string[]) {
  const box = document.getElementById(id) as HTMLInputElement;
  await waitFor(() => expect(box).toBeEnabled());
  fireEvent.mouseDown(box);
  for (const name of names) fireEvent.click(await screen.findByRole('option', { name }));
  fireEvent.blur(box);
}

const CHOICES: Record<string, object[]> = {
  offering: [{ id: OFFERING, label: 'CS101 Algebra, 2027 semester 1' }],
  programme: [{ id: 'BSC-CS', label: 'BSC-CS (v2)', version: 2, catalogue_version: 3 }],
  period: [{ id: '2027-S1', label: '2027-S1: 2027-01-01 to 2027-06-30', version: 1 }],
  provider: [{ id: 'onsite', label: 'onsite' }],
  lecturer: [{ id: STAFF, label: 'Ada (S1)' }],
};

async function fillPublishForm(override = '') {
  await pick('offering-offering', 'CS101 Algebra, 2027 semester 1');
  await pick('offering-programme', 'BSC-CS (v2)');
  await pick('offering-period', '2027-S1: 2027-01-01 to 2027-06-30');
  await pick('offering-provider', 'onsite');
  set('offering-category', 'core');
  set('offering-physical', '60');
  set('offering-instructional', '40');
  set('offering-safety', '50');
  set('offering-approved_override', override);
}

const publishForm = () => screen.getByRole('form', { name: 'Publish offering' });

describe('US-88.8 offerings are published with effective staff authority, bounded capacity and explicit section policy', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.roles = ['program_coordinator'];
    auth.holds = ['TERTIARY_OFFERING_CREATE'];
    vi.mocked(fetchStaffChoices).mockImplementation((_, query) => Promise.resolve(CHOICES[query.kind] as never));
    auth.org = ORG;
    online.value = true;
  });

  it('US-88.8 shows a non-disclosing denied state and calls nothing for a viewer without staff authority', () => {
    auth.roles = ['student'];
    auth.holds = [];
    renderPage();
    expect(screen.getByTestId('denied-state')).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Publish offering' })).not.toBeInTheDocument();
    expect(api.publishOffering).not.toHaveBeenCalled();
  });

  it('US-88.8 a role label alone does not show publishing; the stored grant alone does, and only that', async () => {
    auth.holds = [];
    const first = renderPage();
    expect(screen.queryByRole('form', { name: 'Publish offering' })).not.toBeInTheDocument();
    expect(fetchStaffChoices).not.toHaveBeenCalled();
    first.unmount();
    auth.roles = ['staff'];
    auth.holds = ['TERTIARY_OFFERING_CREATE'];
    renderPage();
    expect(publishForm()).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Assign lecturer' })).not.toBeInTheDocument();
  });

  it('J150 offers lecturers only for the picked programme and sends the picked one', async () => {
    vi.mocked(api.publishOffering).mockResolvedValue({
      status: 'published', offering_id: OFFERING, organization_id: ORG, effective_capacity: 40, lecturer_count: 1,
    });
    renderPage();
    expect(await screen.findByText('Pick the programme first.')).toBeInTheDocument();
    await fillPublishForm();
    await pick('offering-lecturers', 'Ada (S1)');
    expect(fetchStaffChoices).toHaveBeenCalledWith('offerings', {
      organization_id: ORG, kind: 'lecturer', programme_key: 'BSC-CS',
    });
    fireEvent.submit(publishForm());
    await waitFor(() => expect(api.publishOffering).toHaveBeenCalledTimes(1));
    expect(vi.mocked(api.publishOffering).mock.calls[0][0]).toMatchObject({
      lecturer_ids: [STAFF], delivery_provider: 'onsite',
    });
  });

  it('J151 says what to do when no provider is admitted, and publishes nothing', async () => {
    vi.mocked(fetchStaffChoices).mockImplementation((_, query) =>
      Promise.resolve((query.kind === 'provider' ? [] : CHOICES[query.kind]) as never));
    renderPage();
    expect(await screen.findByText(/No delivery provider is admitted/)).toBeInTheDocument();
    fireEvent.submit(publishForm());
    expect(api.publishOffering).not.toHaveBeenCalled();
  });

  it('a list that failed says so and can be tried again', async () => {
    vi.mocked(fetchStaffChoices).mockRejectedValue(new Error('down'));
    renderPage();
    const retry = await screen.findByRole('button', { name: 'Retry Offering' });
    vi.mocked(fetchStaffChoices).mockImplementation((_, query) => Promise.resolve(CHOICES[query.kind] as never));
    fireEvent.click(retry);
    await pick('offering-offering', 'CS101 Algebra, 2027 semester 1');
  });

  it('US-88.8 is online-only: offline shows "needs a connection" and nothing is submitted', () => {
    online.value = false;
    renderPage();
    expect(screen.getByTestId('needs-connection')).toHaveTextContent(/needs a connection/i);
    fireEvent.submit(publishForm());
    expect(fetchStaffChoices).not.toHaveBeenCalled();
    expect(api.publishOffering).not.toHaveBeenCalled();
  });

  it('US-88.8 warns and refuses locally when an override would exceed physical or safety capacity', async () => {
    renderPage();
    await fillPublishForm('20'); // 40 + 20 = 60 > min(60, 50)
    expect(screen.getByTestId('safety-cap-warning')).toHaveTextContent('(50)');
    fireEvent.submit(publishForm());
    expect(api.publishOffering).not.toHaveBeenCalled();
  });

  it('US-88.8 a coordinator without a teaching assignment publishes the exact versions with an intent id', async () => {
    vi.mocked(api.publishOffering).mockResolvedValue({
      status: 'published', offering_id: OFFERING, organization_id: ORG, effective_capacity: 50, lecturer_count: 0,
    });
    renderPage();
    await fillPublishForm('5');
    expect(screen.getByTestId('capacity-summary')).toHaveTextContent('Effective capacity: 45');
    fireEvent.submit(publishForm());
    await waitFor(() => expect(api.publishOffering).toHaveBeenCalledTimes(1));
    const [input, intentId] = vi.mocked(api.publishOffering).mock.calls[0];
    expect(input).toMatchObject({
      organization_id: ORG, offering_id: OFFERING, catalogue_publication_version: 3,
      programme_key: 'BSC-CS', programme_version: 2, period_key: '2027-S1', period_version: 1,
      capacity: { physical: 60, instructional: 40, safety: 50, approved_override: 5 }, lecturer_ids: [],
    });
    expect(intentId).toMatch(/^[0-9a-f-]{36}$/);
    expect(await screen.findByTestId('publish-result')).toHaveTextContent('Offering published');
    expect(within(screen.getAllByTestId('live-result')[0]).getByTestId('publish-result')).toBeInTheDocument();
  });

  it('US-88.8 a stale assignment refuses only that transition with its code and correlation id; a retry keeps the intent', async () => {
    vi.mocked(api.publishOffering)
      .mockRejectedValueOnce(apiError(409, 'OFFERING_LECTURER_ASSIGNMENT_STALE'))
      .mockRejectedValueOnce(apiError(409, 'OFFERING_LECTURER_ASSIGNMENT_STALE', 'req-89'));
    renderPage();
    await fillPublishForm();
    fireEvent.submit(publishForm());
    const alert = await screen.findByTestId('staff-error');
    expect(alert).toHaveTextContent('no longer current');
    expect(alert).toHaveTextContent('OFFERING_LECTURER_ASSIGNMENT_STALE');
    expect(alert).toHaveTextContent('req-88');
    fireEvent.submit(publishForm());
    await waitFor(() => expect(api.publishOffering).toHaveBeenCalledTimes(2));
    const calls = vi.mocked(api.publishOffering).mock.calls;
    expect(calls[1][1]).toBe(calls[0][1]);
  });

  it('US-88.8 the workload projection shows course count, credits, contact hours and rule/source versions', async () => {
    vi.mocked(api.fetchLecturerWorkload).mockResolvedValue({
      organization_id: ORG, staff_id: STAFF, rule_version: 4, source_rule_versions: [3, 4],
      course_count: 2, teaching_credit_hundredths: 600, contact_hundredths: 750,
      assignments: [
        { assignment_id: 'a1', offering_id: 'o1', credit_hundredths: 300, contact_hundredths: 375, rule_version: 3 },
        { assignment_id: 'a2', offering_id: 'o2', credit_hundredths: 300, contact_hundredths: 375, rule_version: 4 },
      ],
    });
    renderPage();
    set('workload-staff-id', STAFF);
    fireEvent.submit(screen.getByRole('form', { name: 'Read lecturer workload' }));
    const projection = await screen.findByTestId('workload-projection');
    expect(projection).toHaveTextContent('Courses: 2');
    expect(projection).toHaveTextContent('Teaching credits: 6.00');
    expect(projection).toHaveTextContent('Weekly contact hours: 7.50');
    expect(projection).toHaveTextContent('Effective rule version 4; source rule versions 3, 4');
    expect(api.fetchLecturerWorkload).toHaveBeenCalledWith(ORG, STAFF);
  });

  it('US-88.8 another school or an unauthorised viewer sees neither rows nor totals', async () => {
    vi.mocked(api.fetchLecturerWorkload).mockRejectedValue(apiError(403, 'LECTURER_WORKLOAD_SCHOOL_SCOPE_REFUSED'));
    renderPage();
    set('workload-staff-id', STAFF);
    fireEvent.submit(screen.getByRole('form', { name: 'Read lecturer workload' }));
    expect(await screen.findByText('Workload not available')).toBeInTheDocument();
    expect(screen.queryByTestId('workload-projection')).not.toBeInTheDocument();
  });

  it('US-88.8 a workload-limit assignment refusal names the override requirement', async () => {
    vi.mocked(api.assignLecturer).mockRejectedValue(apiError(409, 'LECTURER_WORKLOAD_LIMIT'));
    renderPage();
    set('assign-staff-id', STAFF);
    set('assign-offering-id', OFFERING);
    fireEvent.submit(screen.getByRole('form', { name: 'Assign lecturer' }));
    expect(await screen.findByText(/authorised override for the effective rule version/)).toBeInTheDocument();
    expect(vi.mocked(api.assignLecturer).mock.calls[0][0]).toEqual({ organization_id: ORG, staff_id: STAFF, offering_id: OFFERING });
  });

  it('US-88.8 learner choice under an administrator-placement policy is shown as a typed refusal', async () => {
    vi.mocked(api.allocateSection).mockRejectedValue(apiError(403, 'SECTION_LEARNER_CHOICE_DENIED'));
    renderPage();
    set('placement-offering_id', OFFERING);
    set('placement-student_id', STAFF);
    set('placement-section_id', ORG);
    set('placement-policy-version', '2');
    fireEvent.submit(screen.getByRole('form', { name: 'Place learner in section' }));
    expect(await screen.findByText(/configured placement path is unchanged/)).toBeInTheDocument();
  });

  it('US-88.8 capacity rule mirrors the backend: override never above physical or safety', () => {
    expect(assessCapacity({ physical: 60, instructional: 40, safety: 50 })).toEqual({ state: 'ok', effective: 40, instructionalAboveCap: false });
    expect(assessCapacity({ physical: 60, instructional: 40, safety: 50, override: 10 })).toEqual({ state: 'ok', effective: 50, instructionalAboveCap: false });
    expect(assessCapacity({ physical: 60, instructional: 40, safety: 50, override: 11 })).toEqual({ state: 'override_exceeds_safety', cap: 50, requested: 51 });
    expect(assessCapacity({ physical: 30, instructional: 40, safety: 50 })).toEqual({ state: 'ok', effective: 30, instructionalAboveCap: true });
    expect(assessCapacity({ physical: 30, safety: 50 })).toEqual({ state: 'incomplete' });
  });
});
