import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import {
  CASE_ID,
  REPLY,
  REPLY_BODY,
  cardOf,
  contribution,
  dialogClosed,
  fillReason,
  intentOf,
  liveRegion,
  openDialog,
  postCall,
  renderThread,
  rootTopic,
  serverThread,
  submitDialog,
  threadPage,
} from './discussionTestKit';

// FR-007 (BP-BLUEPRINT-0661-ESCALATE-001): escalation writes to the sealed
// safeguarding partition; the page shows only the opaque case id it returns.

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));

const NOTE = 'Learner disclosed a risk at home.';

describe('FR-007 escalate', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it('sends the safeguarding note and announces only the opaque case id', async () => {
    serverThread(get).set(threadPage([rootTopic(), contribution()], { viewer_capabilities: ['lms.discussion.escalate'] }));
    renderThread();
    await screen.findByText(REPLY_BODY);
    post.mockResolvedValueOnce({ data: { case_id: CASE_ID, transition_id: 's1' } });
    const dialog = openDialog(/escalate to safeguarding/i, cardOf(REPLY_BODY));
    expect(within(dialog).getByText(/stored only in the sealed safeguarding record/i)).toBeInTheDocument();
    fireEvent.change(within(dialog).getByRole('textbox', { name: /safeguarding note/i }), { target: { value: NOTE } });
    fillReason(dialog, 'Safeguarding concern');
    submitDialog(dialog, /escalate to safeguarding/i);
    await waitFor(() => expect(liveRegion()).toHaveTextContent(`Case reference: ${CASE_ID}.`));
    const call = postCall(post, 0);
    expect(call[0]).toBe(`/lms/contributions/${REPLY}/escalate`);
    expect(call[1]).toMatchObject({ base_version: 3, safeguarding_note: NOTE });
    intentOf(call);
    await dialogClosed();
    // The note never appears on the page after the dialog closes.
    expect(screen.queryByText(NOTE)).not.toBeInTheDocument();
  });

  it('requires a safeguarding note before it can be sent', async () => {
    serverThread(get).set(threadPage([rootTopic(), contribution()], { viewer_capabilities: ['lms.discussion.escalate'] }));
    renderThread();
    await screen.findByText(REPLY_BODY);
    const dialog = openDialog(/escalate to safeguarding/i, cardOf(REPLY_BODY));
    fillReason(dialog, 'Concern');
    expect(within(dialog).getByRole('button', { name: /escalate to safeguarding/i })).toBeDisabled();
  });
});
