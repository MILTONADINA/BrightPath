/**
 * US-48.8: feedback is requested and submitted once under the exact grant,
 * never because of attendance; offline nothing is queued or retried later,
 * and a disabled release operation renders absent.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { FeedbackSubmitForm, FeedbackTab, type FeedbackQuestion } from '@/pages/events/alumni-event-ops/FeedbackTab';
import { PARTICIPANT_ID, envelopeError, expectNoAxeViolations, renderInOps, setOnline } from './ops-harness';

const api = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

const QUESTIONS: FeedbackQuestion[] = [
  { questionRef: 'would_return', label: 'Would you come again?', choices: [{ choiceRef: 'yes', label: 'Yes' }, { choiceRef: 'no', label: 'No' }] },
];

describe('US-48.8 feedback only from participants with the exact grant', () => {
  beforeEach(() => {
    api.post.mockReset();
    setOnline(true);
  });

  it('sends nothing and queues nothing while offline', async () => {
    setOnline(false);
    renderInOps(<FeedbackSubmitForm participantId={PARTICIPANT_ID} questions={QUESTIONS} />, []);
    await userEvent.click(screen.getByLabelText('Yes'));
    await userEvent.click(screen.getByRole('button', { name: 'Submit feedback' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/offline. Nothing was sent or saved/);
    expect(api.post).not.toHaveBeenCalled();
    // Reconnecting does not replay the attempt on its own.
    setOnline(true);
    window.dispatchEvent(new Event('online'));
    expect(api.post).not.toHaveBeenCalled();
  });

  it('renders the form absent once the release answers the operation disabled', async () => {
    api.post.mockRejectedValueOnce(envelopeError('RELEASE.OPERATION.DISABLED'));
    renderInOps(<FeedbackSubmitForm participantId={PARTICIPANT_ID} questions={QUESTIONS} />, []);
    await userEvent.click(screen.getByLabelText('Yes'));
    await userEvent.click(screen.getByRole('button', { name: 'Submit feedback' }));
    await screen.findByText(/not enabled in this release/);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('states that attendance never authorizes feedback', () => {
    renderInOps(<FeedbackTab />, ['alumni.event.operate']);
    expect(screen.getByTestId('consent-indicator-feedback')).toHaveTextContent(/Attending never permits collecting feedback/);
  });

  it('has no axe violations for the participant form and the operator tab', async () => {
    const form = renderInOps(<FeedbackSubmitForm participantId={PARTICIPANT_ID} questions={QUESTIONS} />, []);
    await expectNoAxeViolations(form.container);
    form.unmount();
    const tab = renderInOps(<FeedbackTab />, ['alumni.event.operate']);
    await waitFor(() => expect(tab.container).not.toBeEmptyDOMElement());
    await expectNoAxeViolations(tab.container);
  });
});
