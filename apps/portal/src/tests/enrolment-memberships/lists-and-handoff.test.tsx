/**
 * Feature 96 FR-013 and FR-014 screen behaviour: the learner list is the current
 * school's only, what each list shows and admits it cut, and a record handed over
 * while an enrolment is pending is kept.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { CapabilityProjection } from '@/components/navigation/capability-projection/capabilityProjection.types';
import {
  classPage, COHORT, LEARNER, learnerPage, RECORD, ready, renderWithQueries, SCHOOL, type,
} from './harness';

const env = vi.hoisted(() => ({
  projection: { status: 'loading' } as CapabilityProjection,
  school: '11111111-1111-4111-8111-111111111111',
}));
const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => env.projection,
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ getCurrentOrganizationId: () => env.school }) }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: http }));

import EnrolmentMembershipPage from '@/pages/academic/enrolment-memberships/EnrolmentMembershipPage';

const ID = 'BP-ENROLMENT-CREATE-001';
const NEW_RECORD = '55555555-5555-4555-8555-555555555555';
const option = 'Amina Otieno (ADM-1)';

const classRow = (id: string, name: string, status = 'published') => ({ id, name, level_code: 'G7', version_no: 1, status });
const page = (rows: unknown[], nextCursor: string | null = null) => ({
  data: { data: rows, meta: { limit: 100, hasMore: nextCursor !== null, nextCursor } },
});

function serve(classes: (cursor?: string) => unknown = () => classPage, learners: unknown = learnerPage) {
  http.get.mockImplementation((path: string, config?: { params?: { cursor?: string } }) =>
    Promise.resolve(path === '/students' ? learners : classes(config?.params?.cursor)));
}

const region = (name: string) => within(screen.getByRole('region', { name }));

beforeEach(() => {
  vi.clearAllMocks();
  env.projection = ready();
  env.school = SCHOOL;
  serve();
});

describe(`${ID} learner list of the current school (INV-TENANCY-003)`, () => {
  it(`${ID} asks GET /students for the current school only, searched or not`, async () => {
    renderWithQueries(<EnrolmentMembershipPage />);
    await waitFor(() => expect(screen.getAllByRole('option', { name: option })).toHaveLength(2));
    const enrolment = region('Enrol a learner');
    fireEvent.change(enrolment.getByLabelText('Find learner'), { target: { value: 'Amina' } });
    fireEvent.click(enrolment.getByRole('button', { name: 'Search learners' }));
    await waitFor(() =>
      expect(http.get.mock.calls.filter((call) => call[0] === '/students')).toHaveLength(2),
    );
    expect(http.get.mock.calls.filter((call) => call[0] === '/students').map((call) => call[1])).toEqual([
      { params: { page: 1, limit: 100, organization_id: SCHOOL } },
      { params: { page: 1, limit: 100, organization_id: SCHOOL, search: 'Amina' } },
    ]);
  });
});

describe(`${ID} FR-013 what the lists show`, () => {
  it(`${ID} offers published class versions only`, async () => {
    serve(() => page([classRow(COHORT, 'Live'), classRow('c-draft', 'Draft', 'draft'), classRow('c-old', 'Old', 'superseded')]));
    renderWithQueries(<EnrolmentMembershipPage />);
    await screen.findByRole('option', { name: 'Live (G7)' });
    expect(screen.queryByRole('option', { name: 'Draft (G7)' })).not.toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Old (G7)' })).not.toBeInTheDocument();
  });

  it(`${ID} follows the class cursor to the last page`, async () => {
    serve((cursor) => (cursor === 'c2' ? page([classRow('c-2', 'Second')]) : page([classRow(COHORT, 'First')], 'c2')));
    renderWithQueries(<EnrolmentMembershipPage />);
    await screen.findByRole('option', { name: 'Second (G7)' });
    expect(screen.getByRole('option', { name: 'First (G7)' })).toBeInTheDocument();
    expect(http.get).toHaveBeenCalledWith('/academic/cohorts', { params: { limit: 100, cursor: 'c2' } });
    expect(screen.queryByText(/classes are listed/)).not.toBeInTheDocument();
  });

  it(`${ID} says so when the class list is cut short`, async () => {
    let served = 0;
    serve(() => {
      served += 1;
      return page([classRow(`c-${served}`, `Class ${served}`)], `after-${served}`);
    });
    renderWithQueries(<EnrolmentMembershipPage />);
    expect(await screen.findByText('Only the first 10 classes are listed.')).toBeInTheDocument();
    expect(served).toBe(10);
  });

  it(`${ID} says so when the learner list is cut short`, async () => {
    serve(undefined, { ...learnerPage, meta: { total: 250, page: 1, limit: 100, hasMore: true } });
    renderWithQueries(<EnrolmentMembershipPage />);
    await waitFor(() =>
      expect(screen.getAllByText('Only the first 1 learners are listed.')).toHaveLength(2),
    );
  });
});

describe(`${ID} FR-013 FR-014 a record handed over while an enrolment is pending`, () => {
  it(`${ID} keeps the new record and its learner when the earlier enrolment succeeds`, async () => {
    let enrolled: (value: unknown) => void = () => {};
    http.post.mockImplementation((path: string) =>
      path === '/enrolment-memberships'
        ? new Promise((resolve) => { enrolled = resolve; })
        : Promise.resolve({ data: { id: NEW_RECORD, organization_id: SCHOOL, learner_id: LEARNER } }),
    );
    renderWithQueries(<EnrolmentMembershipPage />);
    await waitFor(() => expect(screen.getAllByRole('option', { name: option })).toHaveLength(2));
    await screen.findByRole('option', { name: 'Grade 7 Blue (G7)' });
    const enrolment = region('Enrol a learner');
    const prerequisite = region('Authorize a prerequisite');
    fireEvent.change(enrolment.getByLabelText('Learner'), { target: { value: LEARNER } });
    type('Class', COHORT);
    type('Start date', '2027-01-11');
    type('Prerequisite record id', RECORD);
    fireEvent.click(enrolment.getByRole('button', { name: 'Enrol learner' }));
    await enrolment.findByRole('button', { name: 'Enrolling' });

    fireEvent.change(prerequisite.getByLabelText('Learner'), { target: { value: LEARNER } });
    type('Prerequisite kind', 'ACCEPTED_OFFER');
    fireEvent.click(prerequisite.getByRole('button', { name: 'Authorize prerequisite' }));
    await waitFor(() => expect(screen.getByLabelText('Prerequisite record id')).toHaveValue(NEW_RECORD));

    enrolled({ data: { id: 'membership-1', effective_from: '2027-01-11' } });
    await screen.findByText(/Learner enrolled/);
    expect(screen.getByLabelText('Prerequisite record id')).toHaveValue(NEW_RECORD);
    expect(enrolment.getByLabelText('Learner')).toHaveValue(LEARNER);
    expect(screen.getByLabelText('Class')).toHaveValue('');
    expect(screen.getByLabelText('Start date')).toHaveValue('');
  });
});
