/** J003: the governed enrolment prerequisite authorization (feature 96 FR-014). */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { CapabilityProjection } from '@/components/navigation/capability-projection/capabilityProjection.types';
import { untrustedReadView } from '@/components/navigation/capability-projection/capabilityProjectionClient';
import {
  classPage, expectEveryControlNamed, expectOnlyPublishedCalls, httpError, LEARNER, learnerPage,
  RECORD, ready, renderWithQueries, SCHOOL, settle, type,
} from './harness';

const env = vi.hoisted(() => ({
  projection: { status: 'loading' } as CapabilityProjection,
  online: true,
  school: '11111111-1111-4111-8111-111111111111',
}));
const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => env.projection,
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => env.school }),
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => env.online }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: http }));

import EnrolmentMembershipPage from '@/pages/academic/enrolment-memberships/EnrolmentMembershipPage';
import { PrerequisitePanel } from '@/pages/academic/enrolment-memberships/PrerequisitePanel';

const ID = 'BP-ENROLMENT-CREATE-001 FR-014';
const record = {
  id: RECORD, organization_id: SCHOOL, learner_id: LEARNER, prerequisite_kind: 'ACCEPTED_OFFER',
  authorized_at: '2027-01-02T00:00:00.000Z', consumed: false,
};
const panel = (onAuthorized = vi.fn()) =>
  renderWithQueries(<PrerequisitePanel organizationId={SCHOOL} onAuthorized={onAuthorized} />);

async function fill() {
  await screen.findByRole('option', { name: 'Amina Otieno (ADM-1)' });
  type('Learner', LEARNER);
  type('Prerequisite kind', 'ACCEPTED_OFFER');
}
const authorize = () => fireEvent.click(screen.getByRole('button', { name: 'Authorize prerequisite' }));
const sent = (index: number) => http.post.mock.calls[index][1] as Record<string, string>;

describe(`${ID} portal prerequisite authorization`, () => {
  beforeEach(() => {
    vi.clearAllMocks();
    env.projection = ready();
    env.online = true;
    env.school = SCHOOL;
    http.get.mockImplementation((path: string) => Promise.resolve(path === '/students' ? learnerPage : classPage));
  });

  it(`${ID} is not available and calls nothing when the projection is unavailable`, () => {
    env.projection = { status: 'unavailable', failure: 'load_failed', view: untrustedReadView(), atMs: 0 };
    renderWithQueries(<EnrolmentMembershipPage />);
    expect(screen.getByRole('alert')).toHaveTextContent('Enrolment is not available');
    expect(screen.queryByRole('button', { name: 'Authorize prerequisite' })).not.toBeInTheDocument();
    expect(http.get).not.toHaveBeenCalled();
    expect(http.post).not.toHaveBeenCalled();
  });

  it(`${ID} reads no learner list it is not admitted to`, async () => {
    env.projection = ready(['BP-ENROLMENT-CREATE-001']);
    http.post.mockResolvedValue({ data: record });
    panel();
    expect(screen.getByText(/is not available to you/)).toBeInTheDocument();
    type('Learner id', LEARNER);
    type('Prerequisite kind', 'ACCEPTED_OFFER');
    authorize();
    await screen.findByText(/Prerequisite authorized/);
    expect(http.get).not.toHaveBeenCalled();
  });

  it.each([
    ['learner', 'Learner', ''],
    ['kind', 'Prerequisite kind', 'accepted offer'],
  ])(`${ID} sends nothing while the %s alone is not valid`, async (_name, label, value) => {
    panel();
    await fill();
    type(label, value);
    authorize();
    await settle();
    expect(http.post).not.toHaveBeenCalled();
  });

  it(`${ID} sends nothing while the typed learner id is not an id`, async () => {
    env.projection = ready(['BP-ENROLMENT-CREATE-001']);
    panel();
    type('Learner id', 'abc');
    type('Prerequisite kind', 'ACCEPTED_OFFER');
    authorize();
    await settle();
    expect(http.post).not.toHaveBeenCalled();
  });

  it(`${ID} sends nothing when the form is submitted offline`, async () => {
    env.online = false;
    panel();
    await fill();
    fireEvent.submit(screen.getByRole('button', { name: 'Authorize prerequisite' }).closest('form') as HTMLFormElement);
    await settle();
    expect(http.post).not.toHaveBeenCalled();
  });

  it(`${ID} shows the learner list loading, then empty`, async () => {
    http.get.mockResolvedValue({ data: [], meta: { hasMore: false } });
    panel();
    expect(screen.getByRole('progressbar', { name: 'Loading learners' })).toBeInTheDocument();
    expect(await screen.findByText('No learner matches.')).toBeInTheDocument();
  });

  it(`${ID} sends exactly the DTO fields with one intent id, waits for the answer, then hands the record over`, async () => {
    let answer: (value: unknown) => void = () => {};
    http.post.mockImplementation(() => new Promise((resolve) => { answer = resolve; }));
    const onAuthorized = vi.fn();
    panel(onAuthorized);
    await fill();
    authorize();
    await waitFor(() => expect(http.post).toHaveBeenCalledTimes(1));
    const [path, body, config] = http.post.mock.calls[0];
    expect(path).toBe('/enrolment-prerequisites');
    expect(body).toEqual({
      organization_id: SCHOOL, learner_id: LEARNER, prerequisite_kind: 'ACCEPTED_OFFER',
      intent_id: expect.stringMatching(/^[0-9a-f-]{36}$/),
    });
    expect(config).toEqual({ headers: { 'Idempotency-Key': (body as { intent_id: string }).intent_id } });
    expect(screen.getByRole('button', { name: 'Authorizing' })).toBeDisabled();
    expect(onAuthorized).not.toHaveBeenCalled();
    expect(screen.queryByText(/Prerequisite authorized/)).not.toBeInTheDocument();
    answer({ data: record });
    expect(await screen.findByText(/Prerequisite authorized/)).toHaveTextContent(RECORD);
    expect(onAuthorized).toHaveBeenCalledWith(record, { id: LEARNER, label: 'Amina Otieno (ADM-1)' });
    expectOnlyPublishedCalls(http);
  });

  it(`${ID} does not call with a kind the DTO refuses, and ties the error to the field`, async () => {
    panel();
    await screen.findByRole('option', { name: 'Amina Otieno (ADM-1)' });
    type('Prerequisite kind', 'accepted offer');
    authorize();
    await settle();
    expect(http.post).not.toHaveBeenCalled();
    const kind = screen.getByLabelText('Prerequisite kind');
    expect(kind).toHaveAttribute('aria-invalid', 'true');
    expect(kind).toHaveAccessibleDescription(/capital letters/);
    expect(screen.getByLabelText('Learner')).toHaveAccessibleDescription('Choose a learner.');
  });

  it.each([
    [409, 'ENROLMENT_PREREQUISITE_NOT_CONFIGURED', 'no published prerequisite policy'],
    [409, 'ENROLMENT_PREREQUISITE_KIND_NOT_CONFIGURED', 'does not list this kind'],
    [409, 'ENROLMENT_INTENT_REUSED', 'already used for different details'],
    [404, 'NOT_FOUND', 'not found at this school'],
    [403, 'FORBIDDEN', 'not authorised'],
    [400, 'VALIDATION.FAILED', 'did not accept these values'],
  ])(`${ID} shows the refusal %s %s in plain words with its code and keeps what was typed`, async (status, code, words) => {
    http.post.mockRejectedValue(httpError(status, code));
    panel();
    await fill();
    authorize();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(words);
    expect(alert).toHaveTextContent(code);
    expect(screen.getByLabelText('Prerequisite kind')).toHaveValue('ACCEPTED_OFFER');
  });

  it(`${ID} keeps the intent while the outcome is unknown, so it cannot be authorized twice`, async () => {
    http.post
      .mockRejectedValueOnce(httpError(408))
      .mockRejectedValueOnce(httpError(409, 'CONFLICT'))
      .mockResolvedValueOnce({ data: record });
    panel();
    await fill();
    authorize();
    await screen.findByText(/don't know whether this was saved/);
    authorize();
    await waitFor(() => expect(http.post).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Authorize prerequisite' })).toBeEnabled());
    authorize();
    await screen.findByText(/Prerequisite authorized/);
    expect(sent(1).intent_id).toBe(sent(0).intent_id);
    expect(sent(2).intent_id).toBe(sent(0).intent_id);
  });

  it(`${ID} shows not available when the server answers RELEASE.OPERATION.DISABLED`, async () => {
    http.post.mockRejectedValue(httpError(404, 'RELEASE.OPERATION.DISABLED'));
    panel();
    await fill();
    authorize();
    expect(await screen.findByText(/Enrolment is not available/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Authorize prerequisite' })).not.toBeInTheDocument();
  });

  it(`${ID} refuses to send while offline`, () => {
    env.online = false;
    panel();
    expect(screen.getByRole('button', { name: 'Authorize prerequisite' })).toBeDisabled();
  });

  it(`${ID} hands the authorized record and learner to the enrolment action on the page`, async () => {
    http.post.mockResolvedValue({ data: record });
    renderWithQueries(<EnrolmentMembershipPage />);
    const step = within(await screen.findByRole('region', { name: 'Authorize a prerequisite' }));
    await step.findByRole('option', { name: 'Amina Otieno (ADM-1)' });
    fireEvent.change(step.getByLabelText('Learner'), { target: { value: LEARNER } });
    fireEvent.change(step.getByLabelText('Prerequisite kind'), { target: { value: 'ACCEPTED_OFFER' } });
    fireEvent.click(step.getByRole('button', { name: 'Authorize prerequisite' }));
    const enrol = within(screen.getByRole('region', { name: 'Enrol a learner' }));
    await waitFor(() => expect(enrol.getByLabelText('Prerequisite record id')).toHaveValue(RECORD));
    expect(enrol.getByLabelText('Learner')).toHaveValue(LEARNER);
  });

  it(`${ID} never carries a record authorized for one school into another school's enrolment`, async () => {
    let answer: (value: unknown) => void = () => {};
    http.post.mockImplementation(() => new Promise((resolve) => { answer = resolve; }));
    const view = renderWithQueries(<EnrolmentMembershipPage />);
    const step = within(await screen.findByRole('region', { name: 'Authorize a prerequisite' }));
    await step.findByRole('option', { name: 'Amina Otieno (ADM-1)' });
    fireEvent.change(step.getByLabelText('Learner'), { target: { value: LEARNER } });
    fireEvent.change(step.getByLabelText('Prerequisite kind'), { target: { value: 'ACCEPTED_OFFER' } });
    fireEvent.click(step.getByRole('button', { name: 'Authorize prerequisite' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledTimes(1));
    env.school = '55555555-5555-4555-8555-555555555555';
    view.rerender(<EnrolmentMembershipPage />);
    answer({ data: record });
    await new Promise((resolve) => setTimeout(resolve, 20));
    const enrol = within(screen.getByRole('region', { name: 'Enrol a learner' }));
    expect(enrol.getByLabelText('Prerequisite record id')).toHaveValue('');
    expect(screen.queryByText(/Prerequisite authorized/)).not.toBeInTheDocument();
  });

  it(`${ID} names every control and is reached by keyboard in reading order`, async () => {
    const user = userEvent.setup();
    const { container } = panel();
    await screen.findByRole('option', { name: 'Amina Otieno (ADM-1)' });
    expectEveryControlNamed(container);
    expect(screen.getByRole('heading', { level: 2, name: 'Authorize a prerequisite' })).toBeInTheDocument();
    const order = [
      screen.getByRole('textbox', { name: 'Find learner' }),
      screen.getByRole('button', { name: 'Search learners' }),
      screen.getByRole('combobox', { name: 'Learner' }),
      screen.getByRole('textbox', { name: 'Prerequisite kind' }),
      screen.getByRole('button', { name: 'Authorize prerequisite' }),
    ];
    for (const control of order) {
      await user.tab();
      expect(control).toHaveFocus();
    }
  });
});
