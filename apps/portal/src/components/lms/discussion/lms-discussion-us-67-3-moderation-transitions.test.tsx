import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, within } from '@testing-library/react';
import {
  REPLY_BODY,
  cardOf,
  contribution,
  fillReason,
  openDialog,
  refusal,
  renderThread,
  rootTopic,
  serverThread,
  submitDialog,
  threadPage,
} from './discussionTestKit';

// US-67.3: moderate through explicit versioned transitions. Each action is its
// own capability, every action asks for a reason and states what is stored,
// and refusals are discriminated by code even when statuses collide.

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));

const ACTIONS: Array<[string, RegExp]> = [
  ['lms.discussion.report', /^report$/i],
  ['lms.discussion.quarantine', /^quarantine$/i],
  ['lms.discussion.escalate', /escalate to safeguarding/i],
  ['lms.discussion.correct', /^correct$/i],
  ['lms.discussion.block', /block author/i],
];

describe('US-67.3 moderate through explicit versioned transitions', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it.each(ACTIONS)('grant %s shows only its own control', async (cap, name) => {
    serverThread(get).set(threadPage([rootTopic(), contribution()], { viewer_capabilities: [cap] }));
    renderThread();
    await screen.findByText(REPLY_BODY);
    const card = cardOf(REPLY_BODY);
    expect(within(card).getByRole('button', { name })).toBeInTheDocument();
    for (const [, other] of ACTIONS.filter(([c]) => c !== cap)) {
      expect(within(card).queryByRole('button', { name: other })).not.toBeInTheDocument();
    }
  });

  it('every moderation dialog states what is stored and requires a reason', async () => {
    serverThread(get).set(
      threadPage([rootTopic(), contribution()], { viewer_capabilities: ['lms.discussion.report', 'lms.discussion.quarantine'] }),
    );
    renderThread();
    await screen.findByText(REPLY_BODY);
    const dialog = openDialog(/^quarantine$/i, cardOf(REPLY_BODY));
    expect(within(dialog).getByText('What is stored')).toBeInTheDocument();
    expect(within(dialog).getByText(/the version of the contribution you acted on/i)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /^quarantine$/i })).toBeDisabled();
    fillReason(dialog, 'Reason given');
    expect(within(dialog).getByRole('button', { name: /^quarantine$/i })).toBeEnabled();
  });

  it('discriminates two 409 refusals by code', async () => {
    serverThread(get).set(threadPage([rootTopic(), contribution()], { viewer_capabilities: ['lms.discussion.report'] }));
    renderThread();
    await screen.findByText(REPLY_BODY);
    post
      .mockRejectedValueOnce(refusal('LMS.DISCUSSION.INTENT_CONFLICT', 409))
      .mockRejectedValueOnce(refusal('LMS.DISCUSSION.POLICY_NOT_CONFIGURED', 409));
    const dialog = openDialog(/^report$/i, cardOf(REPLY_BODY));
    fillReason(dialog, 'One');
    submitDialog(dialog, /^report$/i);
    expect(await within(dialog).findByText(/already sent with different details/i)).toBeInTheDocument();
    fillReason(dialog, 'Two');
    submitDialog(dialog, /^report$/i);
    expect(await within(dialog).findByText(/has not set the policy this action needs/i)).toBeInTheDocument();
  });
});
