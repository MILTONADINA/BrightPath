/**
 * G5.2 / INV-VERIFY-191 receipt proof for the two enrolment writes (feature 96
 * FR-013, FR-014; BP-ENROLMENT-CREATE-001): saved only on a 2xx; no answer, a
 * 5xx or a 408 is an unknown outcome retried under the same intent; only a
 * definite refusal takes a new intent. Only the network boundary is faked.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import type { CapabilityProjection } from '@/components/navigation/capability-projection/capabilityProjection.types';
import {
  classPage,
  COHORT,
  httpError,
  LEARNER,
  learnerPage,
  RECORD,
  ready,
  renderWithQueries,
  SCHOOL,
  settle,
  type,
} from '../../enrolment-memberships/harness';

const env = vi.hoisted(() => ({ projection: { status: 'loading' } as CapabilityProjection }));
const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => env.projection,
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: http }));

import { MembershipPanel } from '@/pages/academic/enrolment-memberships/MembershipPanel';
import { PrerequisitePanel } from '@/pages/academic/enrolment-memberships/PrerequisitePanel';

const sent = (index: number) => http.post.mock.calls[index][1] as Record<string, string>;
const keyOf = (index: number) =>
  (http.post.mock.calls[index][2] as { headers: Record<string, string> }).headers[
    'Idempotency-Key'
  ];

const WRITES = [
  {
    name: 'enrolment',
    button: 'Enrol learner',
    saved: /Learner enrolled/,
    answer: { data: { id: 'm-1', effective_from: '2027-01-11' } },
    render: () => renderWithQueries(<MembershipPanel organizationId={SCHOOL} handoff={null} />),
    fill: async () => {
      await screen.findByRole('option', { name: 'Amina Otieno (ADM-1)' });
      await screen.findByRole('option', { name: 'Grade 7 Blue (G7)' });
      type('Learner', LEARNER);
      type('Class', COHORT);
      type('Start date', '2027-01-11');
      type('Prerequisite record id', RECORD);
    },
  },
  {
    name: 'prerequisite authorization',
    button: 'Authorize prerequisite',
    saved: /Prerequisite authorized/,
    answer: { data: { id: RECORD, learner_id: LEARNER } },
    render: () =>
      renderWithQueries(<PrerequisitePanel organizationId={SCHOOL} onAuthorized={vi.fn()} />),
    fill: async () => {
      await screen.findByRole('option', { name: 'Amina Otieno (ADM-1)' });
      type('Learner', LEARNER);
      type('Prerequisite kind', 'ACCEPTED_OFFER');
    },
  },
];

const UNKNOWN = [
  ['a 500', httpError(500)],
  ['a 502', httpError(502)],
  ['a 503', httpError(503)],
  ['a 504', httpError(504)],
  ['a 408', httpError(408)],
  ['no answer', Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' })],
] as const;

describe.each(WRITES)(
  'G5.2 INV-VERIFY-191 $name receipt',
  ({ button, saved, answer, render, fill }) => {
    const press = () => fireEvent.click(screen.getByRole('button', { name: button }));
    const settled = () =>
      waitFor(() => expect(screen.getByRole('button', { name: button })).toBeEnabled());

    beforeEach(() => {
      vi.clearAllMocks();
      env.projection = ready();
      http.get.mockImplementation((path: string) =>
        Promise.resolve(path === '/students' ? learnerPage : classPage)
      );
    });

    it('shows nothing as saved while the write is pending, and saved only after the 2xx', async () => {
      let respond: (value: unknown) => void = () => {};
      http.post.mockImplementation(
        () =>
          new Promise((resolve) => {
            respond = resolve;
          })
      );
      render();
      await fill();
      press();
      await waitFor(() => expect(http.post).toHaveBeenCalledTimes(1));
      await settle();
      expect(screen.queryByText(saved)).not.toBeInTheDocument();
      respond(answer);
      expect(await screen.findByText(saved)).toBeInTheDocument();
    });

    it.each(UNKNOWN)(
      'after %s says the outcome is unknown and resends under the same intent',
      async (_case, failure) => {
        http.post.mockRejectedValueOnce(failure).mockResolvedValueOnce(answer);
        render();
        await fill();
        press();
        expect(await screen.findByText(/don't know whether this was saved/)).toBeInTheDocument();
        expect(screen.queryByText(saved)).not.toBeInTheDocument();
        await settled();
        press();
        expect(await screen.findByText(saved)).toBeInTheDocument();
        expect(sent(1).intent_id).toBe(sent(0).intent_id);
        expect(keyOf(1)).toBe(keyOf(0));
        expect(keyOf(0)).toBe(sent(0).intent_id);
      }
    );

    it('shows a coded refusal as a refusal and takes a new intent for the next send', async () => {
      http.post
        .mockRejectedValueOnce(httpError(409, 'ENROLMENT_CONFLICT'))
        .mockResolvedValueOnce(answer);
      render();
      await fill();
      press();
      expect(await screen.findByText(/ENROLMENT_CONFLICT/)).toBeInTheDocument();
      expect(screen.queryByText(/don't know whether this was saved/)).not.toBeInTheDocument();
      await settled();
      press();
      expect(await screen.findByText(saved)).toBeInTheDocument();
      expect(sent(1).intent_id).not.toBe(sent(0).intent_id);
    });

    it('does not come back as saved when the screen is mounted again while pending', async () => {
      http.post.mockImplementation(() => new Promise(() => {}));
      const view = render();
      await fill();
      press();
      await waitFor(() => expect(http.post).toHaveBeenCalledTimes(1));
      view.unmount();
      render();
      await settle();
      expect(screen.queryByText(saved)).not.toBeInTheDocument();
    });
  }
);
