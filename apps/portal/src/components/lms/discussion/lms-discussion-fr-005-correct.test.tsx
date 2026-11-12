import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import {
  REPLY,
  REPLY_BODY,
  cardOf,
  contribution,
  fillReason,
  intentOf,
  liveRegion,
  openDialog,
  postCall,
  refusal,
  renderThread,
  rootTopic,
  serverThread,
  submitDialog,
  threadPage,
} from './discussionTestKit';

// FR-005 (BP-BLUEPRINT-0661-CORRECT-001): an author correction is a new
// version with lineage kept; a non-author is refused by the server's code.

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));

describe('FR-005 correct', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it('sends the corrected text against the version the author saw', async () => {
    serverThread(get).set(threadPage([rootTopic(), contribution({ version: 7 })], { viewer_capabilities: ['lms.discussion.correct'] }));
    renderThread();
    await screen.findByText(REPLY_BODY);
    post.mockResolvedValueOnce({ data: { transition_id: 'c1' } });
    const dialog = openDialog(/^correct$/i, cardOf(REPLY_BODY));
    expect(within(dialog).getByText(/earlier versions are kept as history/i)).toBeInTheDocument();
    fireEvent.change(within(dialog).getByRole('textbox', { name: /corrected text/i }), { target: { value: 'Fixed text' } });
    fillReason(dialog, 'Typo');
    submitDialog(dialog, /^correct$/i);
    await waitFor(() => expect(liveRegion()).toHaveTextContent('Correction recorded as a new version.'));
    const call = postCall(post, 0);
    expect(call[0]).toBe(`/lms/contributions/${REPLY}/correct`);
    expect(call[1]).toMatchObject({ base_version: 7, body: 'Fixed text', reason: 'Typo' });
    intentOf(call);
  });

  it('keeps submit disabled until both the text and the reason are present', async () => {
    serverThread(get).set(threadPage([rootTopic(), contribution()], { viewer_capabilities: ['lms.discussion.correct'] }));
    renderThread();
    await screen.findByText(REPLY_BODY);
    const dialog = openDialog(/^correct$/i, cardOf(REPLY_BODY));
    expect(within(dialog).getByRole('button', { name: /^correct$/i })).toBeDisabled();
    fillReason(dialog, 'Reason');
    expect(within(dialog).getByRole('button', { name: /^correct$/i })).toBeEnabled();
    fireEvent.change(within(dialog).getByRole('textbox', { name: /corrected text/i }), { target: { value: '   ' } });
    expect(within(dialog).getByRole('button', { name: /^correct$/i })).toBeDisabled();
  });

  it('shows the not-author refusal by code', async () => {
    serverThread(get).set(threadPage([rootTopic(), contribution()], { viewer_capabilities: ['lms.discussion.correct'] }));
    renderThread();
    await screen.findByText(REPLY_BODY);
    post.mockRejectedValueOnce(refusal('LMS.DISCUSSION.NOT_AUTHOR', 403));
    const dialog = openDialog(/^correct$/i, cardOf(REPLY_BODY));
    fillReason(dialog, 'Not mine');
    submitDialog(dialog, /^correct$/i);
    expect(await within(dialog).findByText(/only the author of this contribution can correct it/i)).toBeInTheDocument();
  });
});
