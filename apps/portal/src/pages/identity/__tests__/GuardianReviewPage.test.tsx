import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import GuardianReviewPage from '../GuardianReviewPage';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: null,
    grantSchools: ['school'],
    user: { id: 'reviewer' },
    getCurrentTenantId: () => 'tenant',
  }),
}));

it('AC1 holds a pair picked by name, without typing an id', async () => {
  api.get.mockImplementation((_path: string, config: { params: { view: string } }) =>
    Promise.resolve({
      data:
        config.params.view === 'links'
          ? {
              items: [
                {
                  learner_id: 'learner',
                  party_type: 'guardian',
                  party_id: 'party',
                  learner: 'Learner B',
                  guardian: 'Guardian A',
                },
              ],
              next_cursor: null,
            }
          : { items: [], next_cursor: null },
    })
  );
  api.post.mockResolvedValue({ data: { outcome: 'held' } });
  render(<GuardianReviewPage />);
  fireEvent.click(await screen.findByRole('button', { name: /review this link/i }));
  fireEvent.change(screen.getByLabelText(/evidence and source/i), {
    target: { value: 'Court letter' },
  });
  fireEvent.click(screen.getByRole('button', { name: /put on hold now/i }));
  expect(await screen.findByText(/access is on hold/i)).toBeTruthy();
  expect(api.post).toHaveBeenCalledWith(
    '/identity/schools/school/guardian-reviews',
    {
      action: 'hold',
      learner_id: 'learner',
      party_type: 'guardian',
      party_id: 'party',
      reason: 'custody_dispute',
      evidence: 'Court letter',
      intent_id: expect.any(String),
    },
    expect.objectContaining({
      headers: expect.objectContaining({ 'Idempotency-Key': expect.any(String) }),
    })
  );
});

it('M1 same-contact records are ticked; an unticked one is left out of the hold', async () => {
  api.post.mockClear();
  api.get.mockImplementation((_path: string, config: { params: { view: string } }) =>
    Promise.resolve({
      data:
        config.params.view === 'links'
          ? {
              items: [
                {
                  learner_id: 'learner',
                  party_type: 'guardian',
                  party_id: 'party',
                  learner: 'Learner B',
                  guardian: 'Guardian A',
                  same_contact: [
                    { party_id: 'twin', guardian: 'Twin One' },
                    { party_id: 'other', guardian: 'Twin Two' },
                  ],
                },
              ],
              next_cursor: null,
            }
          : {
              items: [
                {
                  case_id: 'c',
                  version: 1,
                  state: 'held',
                  learner: 'Learner C',
                  guardian: 'Guardian C',
                  overdue: false,
                  waiting: false,
                  same_contact: [{ party_id: 'left', guardian: 'Left Record' }],
                  suspended_pickups: [{ pickup_id: 'p1', name: 'CARD-77' }],
                },
              ],
              next_cursor: null,
            },
    })
  );
  render(<GuardianReviewPage />);
  expect(await screen.findByText(/CARD-77/)).toBeTruthy();
  expect(screen.getByText(/Left Record/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /review this link/i }));
  expect(screen.getByRole<HTMLInputElement>('checkbox', { name: /Twin One/ }).checked).toBe(true);
  fireEvent.click(screen.getByRole('checkbox', { name: /Twin Two/ }));
  fireEvent.change(screen.getByLabelText(/evidence and source/i), {
    target: { value: 'Court letter' },
  });
  fireEvent.click(screen.getByRole('button', { name: /put on hold now/i }));
  await screen.findByText(/access is on hold/i);
  expect(api.post).toHaveBeenCalledWith(
    '/identity/schools/school/guardian-reviews',
    expect.objectContaining({ action: 'hold', leave_ids: ['other'] }),
    expect.anything()
  );
});

it('a lift carries the records held with it, and a paused pickup can be released', async () => {
  api.post.mockClear();
  api.get.mockImplementation((_path: string, config: { params: { view: string } }) =>
    Promise.resolve({
      data:
        config.params.view === 'links'
          ? { items: [], next_cursor: null }
          : {
              items: [
                {
                  case_id: 'c',
                  version: 1,
                  state: 'held',
                  learner: 'Learner C',
                  guardian: 'Guardian C',
                  overdue: false,
                  waiting: false,
                  can_lift: true,
                  companions: [{ case_id: 'd', version: 4, guardian: 'Twin Record' }],
                  suspended_pickups: [{ pickup_id: 'p1', name: 'CARD-88' }],
                },
              ],
              next_cursor: null,
            },
    })
  );
  api.post.mockResolvedValue({ data: { outcome: 'held' } });
  render(<GuardianReviewPage />);
  expect(await screen.findByText(/Lifted together with Twin Record/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /release CARD-88/i }));
  await screen.findByText(/access is on hold/i);
  expect(api.post).toHaveBeenLastCalledWith(
    expect.any(String),
    expect.objectContaining({ action: 'release_pickup', pickup_id: 'p1', expected_version: 1 }),
    expect.anything()
  );
  fireEvent.click(await screen.findByRole('button', { name: /lift hold/i }));
  expect(api.post).toHaveBeenLastCalledWith(
    expect.any(String),
    expect.objectContaining({
      action: 'lift',
      companions: [{ case_id: 'd', expected_version: 4 }],
    }),
    expect.anything()
  );
});
