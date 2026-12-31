/**
 * G5.2 / INV-VERIFY-191, feature 31 FR-040: the four enrolment writes (policy
 * draft, publication, prerequisite, enrolment). Real section, transport stub
 * only. An unknown outcome keeps the exact request; a coded refusal does not.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import {
  ADMINISTRATOR_IDS,
  COHORT,
  LEARNER,
  POSTS,
  SCHOOL,
  readyProjection,
  schoolGet,
  schoolPost,
} from '@/tests/support/enrolment-school-stand-in';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
const who = vi.hoisted(() => ({ projection: { status: 'loading' } as unknown }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({
  // No profile school: the context answers the one grant school of the session.
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, getCurrentOrganizationId: () => SCHOOL }),
}));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => who.projection,
}));

import { CohortEnrolSection } from '@/pages/academic/enrolment/CohortEnrolSection';

const answered = (status: number, data: unknown = {}) => ({ response: { status, data } });
const UNKNOWN = 'We could not confirm whether this was saved.';
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const change = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const sentTo = (path: string) => api.post.mock.calls.filter((call) => call[0] === path).map((call) => call[1]);

type Act = 'draft' | 'publish' | 'authorize' | 'enrol';

const BUTTON: Record<Act, string> = {
  draft: 'Save draft',
  publish: 'Publish draft',
  authorize: 'Authorize prerequisite',
  enrol: 'Enrol learner',
};
const DONE: Record<Act, RegExp> = {
  draft: /Draft saved/,
  publish: /Version 1 is published/,
  authorize: /Prerequisite authorized for Amina Otieno/,
  enrol: /Enrolled Amina Otieno/,
};
/** The control whose change would alter the request of each write. */
const HELD: Record<Act, string> = {
  draft: 'Prerequisite kinds',
  publish: 'Prerequisite kinds',
  authorize: 'Learner',
  enrol: 'Class or cohort',
};

/** Drive the screen up to (not including) the press that sends `act`. */
async function upTo(act: Act) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <CohortEnrolSection cohorts={[COHORT]} online />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await screen.findByRole('option', { name: 'Otieno, Amina (ADM-014)' });
  change('Prerequisite kinds', 'ACCEPTED_OFFER');
  if (act === 'draft') return;
  click('Save draft');
  await screen.findByText(DONE.draft);
  if (act === 'publish') return;
  click('Publish draft');
  await screen.findByText(DONE.publish);
  change('Learner', LEARNER.id);
  if (act === 'authorize') return;
  click('Authorize prerequisite');
  await screen.findByText(DONE.authorize);
  change('Class or cohort', COHORT.id);
}

/** The next post to `act` fails with `error`; every other call answers. */
function failOnce(act: Act, error: unknown) {
  let failed = false;
  api.post.mockImplementation((path: string) => {
    if (path === POSTS[act] && !failed) {
      failed = true;
      return Promise.reject(error);
    }
    return schoolPost(path);
  });
}

const ACTS: Act[] = ['draft', 'publish', 'authorize', 'enrol'];
const ERRORS: [string, unknown][] = [
  ['a lost answer', new Error('Network Error')],
  ['a 503', answered(503)],
  ['a 408', answered(408)],
  ['a 429', answered(429)],
];

describe('BP-ENROLMENT-CREATE-001 FR-040 INV-VERIFY-191 receipts of the enrolment writes', () => {
  beforeEach(() => {
    api.get.mockReset().mockImplementation(schoolGet);
    api.post.mockReset().mockImplementation(schoolPost);
    who.projection = readyProjection(ADMINISTRATOR_IDS);
  });

  it.each(ACTS.flatMap((act) => ERRORS.map(([label, error]) => [act, label, error] as const)))(
    'BP-ENROLMENT-CREATE-001 FR-040: %s answered by %s is unknown and the retry sends the same request',
    async (act, _label, error) => {
      failOnce(act, error);
      await upTo(act);
      click(BUTTON[act]);
      expect(await screen.findByText(new RegExp(UNKNOWN))).toBeInTheDocument();
      expect(screen.queryByText(DONE[act])).not.toBeInTheDocument();
      expect(screen.queryByText(/Nothing changed/)).not.toBeInTheDocument();
      expect(screen.getByLabelText(HELD[act])).toBeDisabled();
      expect(sentTo(POSTS[act])).toHaveLength(1);

      click(BUTTON[act]);
      expect(await screen.findByText(DONE[act])).toBeInTheDocument();
      expect(sentTo(POSTS[act])[1]).toEqual(sentTo(POSTS[act])[0]);
    },
  );

  it.each([
    ['draft', answered(409, { error: { code: 'ENROLMENT_POLICY_INTENT_REUSED', message: 'private reason' } }), /already saved with different kinds/],
    ['publish', answered(409, { error: { code: 'ENROLMENT_POLICY_NOT_PUBLISHABLE', message: 'private reason' } }), /cannot be published as configured/],
    ['authorize', answered(409, { error: { code: 'ENROLMENT_PREREQUISITE_NOT_CONFIGURED', message: 'private reason' } }), /Publish a prerequisite policy first/],
    ['enrol', answered(409, { error: { code: 'ENROLMENT_COHORT_FULL', message: 'private reason' } }), /This class or cohort is full/],
  ] as const)(
    'BP-ENROLMENT-CREATE-001 FR-040: a coded refusal of %s is shown plainly and the next attempt uses a new intent',
    async (act, refusal, shown) => {
      failOnce(act, refusal);
      await upTo(act);
      click(BUTTON[act]);
      expect(await screen.findByText(shown)).toBeInTheDocument();
      expect(screen.queryByText(/private reason/)).not.toBeInTheDocument();
      expect(screen.queryByText(DONE[act])).not.toBeInTheDocument();

      click(BUTTON[act]);
      expect(await screen.findByText(DONE[act])).toBeInTheDocument();
      expect(sentTo(POSTS[act])[1].intent_id).not.toBe(sentTo(POSTS[act])[0].intent_id);
    },
  );
});
