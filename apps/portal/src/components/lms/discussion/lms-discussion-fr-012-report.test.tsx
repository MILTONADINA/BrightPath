import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import {
  REPLY,
  REPLY_BODY,
  cardOf,
  contribution,
  dialogClosed,
  fillReason,
  intentOf,
  liveRegion,
  lostResponse,
  openDialog,
  postCall,
  refusal,
  renderThread,
  rootTopic,
  serverThread,
  submitDialog,
  threadPage,
} from './discussionTestKit';

// FR-012 (BP-BLUEPRINT-0661-REPORT-001): a report is one transition per actor
// and version; a retry reuses its intent; refusals are mapped by code.

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));

const GRANT = { viewer_capabilities: ['lms.discussion.report'] };

describe('FR-012 report', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it('reuses the intent id for a retry and mints a new one for a new report', async () => {
    serverThread(get).set(threadPage([rootTopic(), contribution()], GRANT));
    renderThread();
    await screen.findByText(REPLY_BODY);
    post
      .mockRejectedValueOnce(lostResponse())
      .mockResolvedValueOnce({ data: { transition_id: 'r1' } })
      .mockResolvedValueOnce({ data: { transition_id: 'r2' } });
    let dialog = openDialog(/^report$/i, cardOf(REPLY_BODY));
    fillReason(dialog, 'Spam');
    submitDialog(dialog, /^report$/i);
    await within(dialog).findByText(/did not complete/i);
    submitDialog(dialog, /^report$/i);
    await waitFor(() => expect(liveRegion()).toHaveTextContent('Report recorded.'));
    await dialogClosed();
    dialog = openDialog(/^report$/i, cardOf(REPLY_BODY));
    fillReason(dialog, 'Spam');
    submitDialog(dialog, /^report$/i);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(3));
    expect(postCall(post, 0)[0]).toBe(`/lms/contributions/${REPLY}/report`);
    expect(intentOf(postCall(post, 1))).toBe(intentOf(postCall(post, 0)));
    expect(intentOf(postCall(post, 2))).not.toBe(intentOf(postCall(post, 0)));
  });

  it('maps an over-length refusal by code, not by status', async () => {
    serverThread(get).set(threadPage([rootTopic(), contribution()], GRANT));
    renderThread();
    await screen.findByText(REPLY_BODY);
    post.mockRejectedValueOnce(refusal('CONTENT_TOO_LARGE', 400));
    const dialog = openDialog(/^report$/i, cardOf(REPLY_BODY));
    fillReason(dialog, 'Long');
    submitDialog(dialog, /^report$/i);
    expect(await within(dialog).findByText(/the text is too long/i)).toBeInTheDocument();
  });

  it('returns focus to the report button after cancelling', async () => {
    serverThread(get).set(threadPage([rootTopic(), contribution()], GRANT));
    renderThread();
    await screen.findByText(REPLY_BODY);
    const trigger = within(cardOf(REPLY_BODY)).getByRole('button', { name: /^report$/i });
    trigger.focus();
    const dialog = openDialog(/^report$/i, cardOf(REPLY_BODY));
    fireEvent.click(within(dialog).getByRole('button', { name: /cancel/i }));
    await dialogClosed();
    await waitFor(() => expect(document.activeElement).toBe(trigger));
  });
});
