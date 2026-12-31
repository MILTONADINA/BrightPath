/** J002: the single-learner enrolment membership action (feature 96 FR-013). */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { CapabilityProjection } from '@/components/navigation/capability-projection/capabilityProjection.types';
import {
  classPage, COHORT, expectEveryControlNamed, expectOnlyPublishedCalls, httpError, LEARNER, learnerPage,
  RECORD, ready, renderWithQueries, SCHOOL, settle, type,
} from './harness';

const env = vi.hoisted(() => ({
  projection: { status: 'loading' } as CapabilityProjection,
  school: null as string | null,
  online: true,
}));
const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => env.projection,
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ getCurrentOrganizationId: () => env.school }) }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => env.online }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: http }));

import EnrolmentMembershipPage from '@/pages/academic/enrolment-memberships/EnrolmentMembershipPage';
import { MembershipPanel } from '@/pages/academic/enrolment-memberships/MembershipPanel';

const ID = 'BP-ENROLMENT-CREATE-001 FR-013';
const serveLists = () =>
  http.get.mockImplementation((path: string) => Promise.resolve(path === '/students' ? learnerPage : classPage));

const panel = () => renderWithQueries(<MembershipPanel organizationId={SCHOOL} handoff={null} />);

async function fill() {
  await screen.findByRole('option', { name: 'Amina Otieno (ADM-1)' });
  await screen.findByRole('option', { name: 'Grade 7 Blue (G7)' });
  type('Learner', LEARNER);
  type('Class', COHORT);
  type('Start date', '2027-01-11');
  type('Prerequisite record id', RECORD);
}
const enrol = () => fireEvent.click(screen.getByRole('button', { name: 'Enrol learner' }));
const sent = (index: number) => http.post.mock.calls[index][1] as Record<string, string>;

describe(`${ID} portal single-learner enrolment`, () => {
  beforeEach(() => {
    vi.clearAllMocks();
    env.projection = ready();
    env.school = SCHOOL;
    env.online = true;
    serveLists();
  });

  it(`${ID} shows loading and calls nothing while the capability projection loads`, () => {
    env.projection = { status: 'loading' } as CapabilityProjection;
    renderWithQueries(<EnrolmentMembershipPage />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading');
    expect(http.get).not.toHaveBeenCalled();
    expect(http.post).not.toHaveBeenCalled();
  });

  it(`${ID} is not available and calls nothing when the operation is not admitted`, () => {
    env.projection = ready(['BP-LEARNER-ONBOARD-001']);
    renderWithQueries(<EnrolmentMembershipPage />);
    expect(screen.getByRole('alert')).toHaveTextContent('Enrolment is not available');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(http.get).not.toHaveBeenCalled();
    expect(http.post).not.toHaveBeenCalled();
  });

  it(`${ID} asks for a school and calls nothing when the signed-in person has none`, () => {
    env.school = null;
    renderWithQueries(<EnrolmentMembershipPage />);
    expect(screen.getByText(/no current school/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/school/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(http.get).not.toHaveBeenCalled();
  });

  it(`${ID} shows list loading states, then empty states`, async () => {
    http.get.mockImplementation((path: string) =>
      Promise.resolve(
        path === '/students'
          ? { data: [], meta: { hasMore: false } }
          : { data: { data: [], meta: { hasMore: false, nextCursor: null } } },
      ),
    );
    panel();
    expect(screen.getByRole('progressbar', { name: 'Loading learners' })).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Loading classes' })).toBeInTheDocument();
    expect(await screen.findByText('No learner matches.')).toBeInTheDocument();
    expect(await screen.findByText('No published class yet.')).toBeInTheDocument();
  });

  it(`${ID} a list that cannot be read shows the refusal and accepts the typed id`, async () => {
    http.get.mockRejectedValue(httpError(403, 'FORBIDDEN'));
    http.post.mockResolvedValue({ data: { id: 'm-1', effective_from: '2027-01-11' } });
    panel();
    await waitFor(() => expect(screen.getAllByText(/FORBIDDEN/)).toHaveLength(2));
    type('Learner id', LEARNER);
    type('Class version id', COHORT);
    type('Start date', '2027-01-11');
    type('Prerequisite record id', RECORD);
    enrol();
    await waitFor(() => expect(http.post).toHaveBeenCalledTimes(1));
    expect(sent(0)).toMatchObject({ learner_id: LEARNER, cohort_version_id: COHORT });
  });

  it(`${ID} reads no list it is not admitted to: with the enrolment operation alone there is no GET`, async () => {
    env.projection = ready(['BP-ENROLMENT-CREATE-001']);
    http.post.mockResolvedValue({ data: { id: 'm-1', effective_from: '2027-01-11' } });
    panel();
    expect(screen.getAllByText(/is not available to you/)).toHaveLength(2);
    type('Learner id', LEARNER);
    type('Class version id', COHORT);
    type('Start date', '2027-01-11');
    type('Prerequisite record id', RECORD);
    enrol();
    await screen.findByText(/Learner enrolled/);
    expect(http.get).not.toHaveBeenCalled();
  });

  it.each([
    ['BP-LEARNER-ONBOARD-BATCH-001', '/students'],
    ['BP-ACADEMIC-COHORT-001', '/academic/cohorts'],
    ['BP-LEARNER-ONBOARD-001', '/academic/cohorts'],
  ])(`${ID} with only %s besides enrolment reads only %s`, async (capability, path) => {
    env.projection = ready(['BP-ENROLMENT-CREATE-001', capability]);
    panel();
    await waitFor(() => expect(http.get).toHaveBeenCalled());
    expect([...new Set(http.get.mock.calls.map((call) => call[0]))]).toEqual([path]);
  });

  it.each([
    ['learner', 'Learner', ''],
    ['class', 'Class', ''],
    ['start date', 'Start date', ''],
    ['prerequisite record', 'Prerequisite record id', 'not-an-id'],
  ])(`${ID} sends nothing while the %s alone is not valid`, async (_name, label, value) => {
    panel();
    await fill();
    type(label, value);
    enrol();
    await settle();
    expect(http.post).not.toHaveBeenCalled();
  });

  it.each(['Learner id', 'Class version id'])(`${ID} sends nothing while the typed %s is not an id`, async (label) => {
    env.projection = ready(['BP-ENROLMENT-CREATE-001']);
    panel();
    type('Learner id', LEARNER);
    type('Class version id', COHORT);
    type('Start date', '2027-01-11');
    type('Prerequisite record id', RECORD);
    type(label, 'abc');
    enrol();
    await settle();
    expect(http.post).not.toHaveBeenCalled();
  });

  it(`${ID} sends nothing when the form is submitted offline`, async () => {
    env.online = false;
    panel();
    await fill();
    fireEvent.submit(screen.getByRole('button', { name: 'Enrol learner' }).closest('form') as HTMLFormElement);
    await settle();
    expect(http.post).not.toHaveBeenCalled();
  });

  it(`${ID} searches learners through the published list with the typed term`, async () => {
    panel();
    await screen.findByRole('option', { name: 'Amina Otieno (ADM-1)' });
    type('Find learner', ' Amina ');
    fireEvent.click(screen.getByRole('button', { name: 'Search learners' }));
    await waitFor(() =>
      expect(http.get).toHaveBeenCalledWith('/students', {
        params: { page: 1, limit: 100, organization_id: SCHOOL, search: 'Amina' },
      }),
    );
  });

  it(`${ID} sends exactly the DTO fields with one intent id as Idempotency-Key and changes nothing before the answer`, async () => {
    let answer: (value: unknown) => void = () => {};
    http.post.mockImplementation(() => new Promise((resolve) => { answer = resolve; }));
    panel();
    await fill();
    enrol();
    await waitFor(() => expect(http.post).toHaveBeenCalledTimes(1));
    const [path, body, config] = http.post.mock.calls[0];
    expect(path).toBe('/enrolment-memberships');
    expect(body).toEqual({
      organization_id: SCHOOL, learner_id: LEARNER, cohort_version_id: COHORT,
      effective_from: '2027-01-11', prerequisite_record_id: RECORD,
      intent_id: expect.stringMatching(/^[0-9a-f-]{36}$/),
    });
    expect(config).toEqual({ headers: { 'Idempotency-Key': (body as { intent_id: string }).intent_id } });
    expect(screen.getByRole('button', { name: 'Enrolling' })).toBeDisabled();
    expect(screen.queryByText(/Learner enrolled/)).not.toBeInTheDocument();
    expect(screen.getByLabelText('Prerequisite record id')).toHaveValue(RECORD);
    answer({ data: { id: 'membership-9', effective_from: '2027-01-11' } });
    expect(await screen.findByText(/Learner enrolled/)).toHaveTextContent('membership-9');
    expect(screen.getByLabelText('Prerequisite record id')).toHaveValue('');
    expectOnlyPublishedCalls(http);
  });

  it(`${ID} does not call with values the DTO refuses, and ties each error to its field`, async () => {
    panel();
    await screen.findByRole('option', { name: 'Amina Otieno (ADM-1)' });
    type('Prerequisite record id', 'not-an-id');
    enrol();
    await settle();
    expect(http.post).not.toHaveBeenCalled();
    const record = screen.getByLabelText('Prerequisite record id');
    expect(record).toHaveAttribute('aria-invalid', 'true');
    expect(record).toHaveAccessibleDescription(/record id/i);
    expect(screen.getByLabelText('Learner')).toHaveAccessibleDescription('Choose a learner.');
    expect(screen.getByLabelText('Class')).toHaveAccessibleDescription('Choose a class.');
    expect(screen.getByLabelText('Start date')).toHaveAccessibleDescription('Enter the start date.');
  });

  it.each([
    [409, 'ENROLMENT_PREREQUISITE_NOT_CONFIGURED', 'no published prerequisite policy'],
    [409, 'ENROLMENT_PREREQUISITE_NOT_AUTHORIZED', 'not an unused authorization'],
    [409, 'ENROLMENT_DUPLICATE_ACTIVE', 'already enrolled in this class'],
    [409, 'ENROLMENT_COHORT_NOT_CURRENT', 'no longer the current version'],
    [409, 'ENROLMENT_COHORT_FULL', 'no free seat'],
    [409, 'ENROLMENT_PERIOD_NOT_OPEN', 'period is not open'],
    [409, 'ENROLMENT_INTENT_REUSED', 'already used for different details'],
    [409, 'ENROLMENT_CONFLICT', 'Another change'],
    [409, 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST', 'already used for different details'],
    [422, 'ENROLMENT_APPLICATION_DECISION_REQUIRED', 'still needs a decision'],
    [404, 'NOT_FOUND', 'not found at this school'],
    [403, 'FORBIDDEN', 'not authorised'],
  ])(`${ID} shows the refusal %s %s in plain words with its code and keeps what was typed`, async (status, code, words) => {
    http.post.mockRejectedValue(httpError(status, code));
    panel();
    await fill();
    enrol();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(words);
    expect(alert).toHaveTextContent(code);
    expect(screen.getByLabelText('Prerequisite record id')).toHaveValue(RECORD);
  });

  it(`${ID} takes a new intent after a definite refusal, and keeps it while the outcome is unknown`, async () => {
    http.post
      .mockRejectedValueOnce(httpError(409, 'ENROLMENT_COHORT_FULL'))
      .mockRejectedValueOnce(httpError(null))
      .mockRejectedValueOnce(httpError(503))
      .mockResolvedValueOnce({ data: { id: 'm-1', effective_from: '2027-01-11' } });
    panel();
    await fill();
    enrol();
    await screen.findByText(/ENROLMENT_COHORT_FULL/);
    enrol();
    await screen.findByText(/don't know whether this was saved/);
    enrol();
    await waitFor(() => expect(http.post).toHaveBeenCalledTimes(3));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Enrol learner' })).toBeEnabled());
    enrol();
    await screen.findByText(/Learner enrolled/);
    expect(sent(1).intent_id).not.toBe(sent(0).intent_id);
    expect(sent(2).intent_id).toBe(sent(1).intent_id);
    expect(sent(3).intent_id).toBe(sent(1).intent_id);
  });

  it(`${ID} an indeterminate key is kept until the person asks to start a new request`, async () => {
    http.post.mockRejectedValue(httpError(409, 'IDEMPOTENCY_OUTCOME_INDETERMINATE'));
    panel();
    await fill();
    enrol();
    await screen.findByText(/IDEMPOTENCY_OUTCOME_INDETERMINATE/);
    enrol();
    await waitFor(() => expect(http.post).toHaveBeenCalledTimes(2));
    expect(sent(1).intent_id).toBe(sent(0).intent_id);
    fireEvent.click(await screen.findByRole('button', { name: 'Start a new request' }));
    enrol();
    await waitFor(() => expect(http.post).toHaveBeenCalledTimes(3));
    expect(sent(2).intent_id).not.toBe(sent(0).intent_id);
  });

  it.each(['RELEASE.OPERATION.DISABLED', 'RELEASE.AUTHORITY.UNAVAILABLE', 'RELEASE_AUTHORITY_UNAVAILABLE'])(
    `${ID} shows not available when the server answers %s`,
    async (code) => {
      http.post.mockRejectedValue(httpError(503, code));
      panel();
      await fill();
      enrol();
      expect(await screen.findByText(/Enrolment is not available/)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Enrol learner' })).not.toBeInTheDocument();
    },
  );

  it(`${ID} refuses to send while offline`, async () => {
    env.online = false;
    panel();
    expect(screen.getByText(/You are offline/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Enrol learner' })).toBeDisabled();
  });

  it(`${ID} names every control, keeps heading order and works by keyboard`, async () => {
    const { container } = renderWithQueries(<EnrolmentMembershipPage />);
    const region = await screen.findByRole('region', { name: 'Enrol a learner' });
    await screen.findAllByRole('option', { name: 'Amina Otieno (ADM-1)' });
    expectEveryControlNamed(container);
    expect(screen.getAllByRole('heading').map((h) => `${h.tagName} ${h.textContent}`)).toEqual([
      'H1 Enrol one learner', 'H2 Authorize a prerequisite', 'H2 Enrol a learner',
    ]);
    expect(region).toBeInTheDocument();
  });

  it(`${ID} reaches every control of the enrolment action with the keyboard in reading order`, async () => {
    const user = userEvent.setup();
    panel();
    await screen.findByRole('option', { name: 'Amina Otieno (ADM-1)' });
    await screen.findByRole('option', { name: 'Grade 7 Blue (G7)' });
    const order = [
      screen.getByRole('textbox', { name: 'Find learner' }),
      screen.getByRole('button', { name: 'Search learners' }),
      screen.getByRole('combobox', { name: 'Learner' }),
      screen.getByRole('combobox', { name: 'Class' }),
      screen.getByLabelText('Start date'),
      screen.getByRole('textbox', { name: 'Prerequisite record id' }),
      screen.getByRole('button', { name: 'Enrol learner' }),
    ];
    for (const control of order) {
      await user.tab();
      expect(control).toHaveFocus();
    }
  });
});
