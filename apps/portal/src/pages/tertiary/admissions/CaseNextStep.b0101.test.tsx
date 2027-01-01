/**
 * b0101, G5.2 / INV-VERIFY-191: answer an offer, then enrol. Real panel, transport stub
 * only. Unknown outcome (5xx, 408, lost answer) keeps the intent; a coded 4xx
 * refusal ends it; changed content takes a new one and an undone edit gets the
 * first one back.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
const who = vi.hoisted(() => ({ projection: { status: 'loading' } as unknown }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: api }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => who.projection,
}));

import { CaseNextStep } from './CaseNextStep';

const ORG = '00000000-0000-4000-8000-000000000002';
const CASE = '00000000-0000-4000-8000-000000000003';
const DECISION = '00000000-0000-4000-8000-000000000004';
const ANSWER = 'tertiary.offer.respond';
const ENROL = 'tertiary.enrolment.create';

let status = 'OFFERED';
let expired = false;

const offer = () => ({
  case_id: CASE,
  case_status: status,
  current: { decision_id: DECISION, offer_version: 3 },
  expired,
  school_timezone: 'Africa/Nairobi',
  server_now: '2027-01-01T00:00:00Z',
  versions: [],
  responses: [],
});
const row = { id: CASE, applicant_ref: 'APP-1', enrolment_id: null };
const answered = (code: number, errorCode?: string) => ({
  response: { status: code, data: errorCode ? { code: errorCode } : {} },
});

function mount(admitted: string[] = [ANSWER, ENROL]) {
  who.projection = { status: 'ready', admitted: new Set(admitted), fetchedAtMs: Date.now() };
  const onEnrolled = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <CaseNextStep organizationId={ORG} caseId={CASE} onEnrolled={onEnrolled} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return onEnrolled;
}

const bodies = () => api.post.mock.calls.map((call) => call[1] as { intent_id: string; response?: string });
const choose = async (label: 'Accept' | 'Decline') =>
  fireEvent.click(await screen.findByRole('radio', { name: label }));
const send = async (count: number) => {
  const button = await screen.findByRole('button', { name: 'Record answer' });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
  await waitFor(() => expect(api.post).toHaveBeenCalledTimes(count));
  await waitFor(() => expect(button).toBeEnabled());
};

beforeEach(() => {
  status = 'OFFERED';
  expired = false;
  api.get.mockReset().mockImplementation((url: string) =>
    Promise.resolve({
      data: url.endsWith('/offer') ? offer() : row,
    }),
  );
  api.post.mockReset();
});

describe('b0101 offer answer from the case', () => {
  it('sends the decision id, offer version and applicant reference the server read', async () => {
    api.post.mockResolvedValue({ data: { response: 'ACCEPT' } });
    mount();
    await choose('Accept');
    await send(1);
    expect(api.post.mock.calls[0][0]).toBe(`/tertiary/offers/${DECISION}/responses`);
    expect(bodies()[0]).toMatchObject({
      organization_id: ORG,
      response: 'ACCEPT',
      offer_version: 3,
      applicant_ref: 'APP-1',
    });
    expect(api.post.mock.calls[0][2]).toEqual({ headers: { 'Idempotency-Key': bodies()[0].intent_id } });
  });

  it.each([
    ['a lost answer', new Error('Network Error')],
    ['a 500', answered(500)],
    ['a 408', answered(408)],
    ['an abandoned step-up', answered(403, 'SECURITY.STEP_UP.REQUIRED')],
  ])('keeps the intent after %s', async (_name, failure) => {
    api.post.mockRejectedValue(failure);
    mount();
    await choose('Accept');
    await send(1);
    await send(2);
    expect(bodies()[1].intent_id).toBe(bodies()[0].intent_id);
  });

  it('takes a new intent for changed content and the first one back for an undone edit', async () => {
    api.post.mockRejectedValue(new Error('Network Error'));
    mount();
    await choose('Accept');
    await send(1);
    await choose('Decline');
    await send(2);
    await choose('Accept');
    await send(3);
    expect(bodies()[1].intent_id).not.toBe(bodies()[0].intent_id);
    expect(bodies()[2].intent_id).toBe(bodies()[0].intent_id);
  });

  it('ends the intent on a coded 4xx refusal and says nothing was saved', async () => {
    api.post.mockRejectedValue(answered(409, 'TERTIARY.STATE.CONFLICT'));
    mount();
    await choose('Accept');
    await send(1);
    expect(await screen.findByRole('alert')).toHaveTextContent('changed since you opened it');
    await send(2);
    expect(bodies()[1].intent_id).not.toBe(bodies()[0].intent_id);
  });

  it('asks for the answer duty, not the enrolment duty', async () => {
    mount([ANSWER]);
    expect(await screen.findByRole('button', { name: 'Record answer' })).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith(`/tertiary/admissions/cases/${CASE}`, {
      params: { organization_id: ORG },
    });
  });

  it.each([[[ENROL]], [['tertiary.application.review']]])(
    'shows no answer control to %j',
    async (admitted) => {
      mount(admitted);
      await new Promise((done) => setTimeout(done, 20));
      expect(screen.queryByRole('button', { name: 'Record answer' })).toBeNull();
    },
  );

  it('offers no answer on an expired offer', async () => {
    expired = true;
    mount();
    expect(await screen.findByText(/offer has expired/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Record answer' })).toBeNull();
  });
});

describe('b0101 enrolment from the case', () => {
  beforeEach(() => {
    status = 'OFFER_ACCEPTED';
  });
  const enrol = async (count: number) => {
    const button = await screen.findByRole('button', { name: 'Enrol applicant' });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(count));
  };

  it('asks for the enrolment duty, not the answer duty', async () => {
    mount([ANSWER]);
    await new Promise((done) => setTimeout(done, 20));
    expect(screen.queryByRole('button', { name: 'Enrol applicant' })).toBeNull();
  });

  it('keeps one intent through a lost answer, then reports the enrolment', async () => {
    api.post.mockRejectedValueOnce(new Error('Network Error')).mockResolvedValue({ data: { id: 'enrolment-1' } });
    const onEnrolled = mount();
    await enrol(1);
    await enrol(2);
    expect(api.post.mock.calls[0][0]).toBe('/tertiary/enrolments');
    expect(bodies()[0]).toMatchObject({ organization_id: ORG, case_id: CASE, learner_ref: 'APP-1' });
    expect(bodies()[1].intent_id).toBe(bodies()[0].intent_id);
    await waitFor(() => expect(onEnrolled).toHaveBeenCalledWith('enrolment-1'));
  });

  it('sends the same intent when pressed again after a success', async () => {
    api.post.mockResolvedValue({ data: { id: 'enrolment-1' } });
    mount();
    await enrol(1);
    await enrol(2);
    expect(bodies()[1].intent_id).toBe(bodies()[0].intent_id);
  });

  it('shows a missing policy as a refusal that saved nothing', async () => {
    api.post.mockRejectedValue(answered(409, 'TERTIARY.POLICY.MISSING'));
    mount();
    await enrol(1);
    expect(await screen.findByRole('alert')).toHaveTextContent('has not published');
  });
});
