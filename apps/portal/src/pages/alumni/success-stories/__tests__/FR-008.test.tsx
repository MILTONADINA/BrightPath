// FR-008 (BP-BLUEPRINT-0719-001): publishing a success story needs claim
// verification, subject authority or lawful basis, exact approved fields,
// audience, expiry, and withdrawal/correction. Portal half.
// Authored, not run this round (owner order 2026-11-10).

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const h = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn(), online: { value: true } }));
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...a: unknown[]) => h.get(...a), post: (...a: unknown[]) => h.post(...a) },
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => h.online.value }));

import {
  createStoryDraft,
  publishStory,
  recordClaimVerification,
  recordSubjectAuthority,
  withdrawStory,
} from '@/lib/api/alumni-success-stories';
import {
  STORY_ID,
  SUBJECT_ID,
  chooseSettings,
  happyBackend,
  httpError,
  networkError,
  openPreview,
  recordAuthority,
  renderEditor,
  saveDraft,
  verifyClaim,
} from './story-fixtures';

const publishButton = () => screen.getByRole('button', { name: 'Publish story' });

beforeEach(() => {
  h.post.mockReset();
  h.get.mockReset();
  h.online.value = true;
  h.post.mockImplementation(happyBackend());
});

describe('FR-008 success-story API client', () => {
  it('FR-008 every mutation sends Idempotency-Key equal to the body intent_id on the exact route', async () => {
    const id = '77777777-7777-4777-8777-777777777777';
    await createStoryDraft({ subject_alumni_id: SUBJECT_ID, headline: 'abc', body: 'def' }, id);
    await recordClaimVerification(STORY_ID, { evidence_ref: 'EV-1' }, id);
    await recordSubjectAuthority(STORY_ID, { basis: 'LAWFUL_BASIS', receipt_ref: 'RC-1', approved_fields: ['BODY'] }, id);
    await publishStory(STORY_ID, { audience: 'PUBLIC', fields: ['BODY'], expires_at: '2099-01-01T00:00:00.000Z' }, id);
    await withdrawStory(STORY_ID, { kind: 'WITHDRAWN' }, id);
    const urls = h.post.mock.calls.map((c) => c[0]);
    expect(urls).toEqual([
      '/alumni/success-stories',
      `/alumni/success-stories/${STORY_ID}/claim-verifications`,
      `/alumni/success-stories/${STORY_ID}/subject-authorities`,
      `/alumni/success-stories/${STORY_ID}/publications`,
      `/alumni/success-stories/${STORY_ID}/withdraw`,
    ]);
    for (const [, body, cfg] of h.post.mock.calls) {
      expect(body.intent_id).toBe(id);
      expect(cfg.headers['Idempotency-Key']).toBe(id);
    }
  });

  it('FR-008 the client never reads stories: no GET is issued by the editor', async () => {
    const user = userEvent.setup();
    renderEditor();
    await saveDraft(user);
    expect(h.get).not.toHaveBeenCalled();
  });
});

describe('FR-008 success-story editor', () => {
  it('FR-008 publish stays disabled until the server confirms claim verification and subject authority', async () => {
    const user = userEvent.setup();
    renderEditor();
    await saveDraft(user);
    await openPreview(user);
    expect(publishButton()).toBeDisabled();
    expect(screen.getByTestId('story-publish-blockers')).toHaveTextContent('claim verification');

    await user.click(screen.getByRole('button', { name: /Claim verification/ }));
    await verifyClaim(user);
    await recordAuthority(user, ['Headline', 'Story text']);
    await chooseSettings(user, ['Headline']);
    await openPreview(user);
    expect(publishButton()).toBeEnabled();
  });

  it('FR-008 settings offer only approved fields and the preview shows exactly the selected approved fields', async () => {
    const user = userEvent.setup();
    renderEditor();
    await saveDraft(user);
    await verifyClaim(user);
    await recordAuthority(user, ['Headline']);
    const group = await screen.findByRole('group', { name: 'Publication settings' });
    expect(within(group).queryByLabelText('Story text')).toBeNull();
    expect(within(group).queryByLabelText('Name')).toBeNull();
    await chooseSettings(user, ['Headline']);
    await openPreview(user);
    const preview = screen.getByTestId('story-preview');
    expect(preview).toHaveTextContent('From our lab to a vaccine plant');
    expect(preview).not.toHaveTextContent('quality control');

    await user.click(publishButton());
    await screen.findByTestId('story-published');
    const [, body, cfg] = h.post.mock.calls.find((c) => String(c[0]).endsWith('/publications'))!;
    expect(body.fields).toEqual(['HEADLINE']);
    expect(body.audience).toBe('PUBLIC');
    expect(Date.parse(body.expires_at)).toBeGreaterThan(Date.now());
    expect(cfg.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('FR-008 a correction returns the story to draft and the old claim no longer allows publishing', async () => {
    const user = userEvent.setup();
    renderEditor();
    await saveDraft(user);
    await verifyClaim(user);
    await recordAuthority(user, ['Headline']);
    await chooseSettings(user, ['Headline']);
    await openPreview(user);
    await user.click(publishButton());
    await screen.findByTestId('story-published');

    await user.click(screen.getByRole('button', { name: 'Withdraw or correct' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByLabelText('Take the story down for correction'));
    await user.click(within(dialog).getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByTestId('story-state')).toHaveTextContent('corrected, version 2');
    expect(screen.getByTestId('story-claim-status')).toHaveTextContent('not current');
    // Focus returns to the control that opened the dialog.
    await waitFor(() => expect(screen.getByRole('button', { name: 'Withdraw or correct' })).toHaveFocus());
    await openPreview(user);
    expect(publishButton()).toBeDisabled();
  });

  it('FR-008 withdrawal denies new disclosure, keeps provenance and locks the editor', async () => {
    const user = userEvent.setup();
    renderEditor();
    await saveDraft(user);
    await user.click(screen.getByRole('button', { name: 'Withdraw or correct' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByLabelText('Withdraw the story permanently'));
    await user.click(within(dialog).getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(screen.getByTestId('story-state')).toHaveTextContent('Withdrawn'));
    expect(screen.getByTestId('story-state')).toHaveTextContent('record is kept');
    expect(screen.queryByRole('button', { name: 'Withdraw or correct' })).toBeNull();
  });

  it('FR-008 offline is connected-only: explicit message and no request', () => {
    h.online.value = false;
    renderEditor();
    expect(screen.getByTestId('mentorship-offline')).toHaveTextContent('nothing is saved on this device');
    expect(h.post).not.toHaveBeenCalled();
  });

  it('FR-008 an absent capability or disabled operation shows the denied state', async () => {
    h.post.mockRejectedValueOnce(httpError(403, 'ALUMNI.CAPABILITY.NOT_GRANTED'));
    const user = userEvent.setup();
    renderEditor();
    const form = screen.getByRole('form', { name: 'Story draft' });
    await user.type(within(form).getByLabelText(/^Headline/), 'A headline');
    await user.type(within(form).getByLabelText(/^Story text/), 'A story body');
    await user.click(within(form).getByRole('button', { name: 'Save draft' }));
    expect(await screen.findByTestId('story-denied')).toHaveTextContent('Mentorship roles and mentorship consent do not grant it');
  });

  it('FR-008 a 409 conflict is shown as stale with a reload, distinct from an error', async () => {
    const user = userEvent.setup();
    renderEditor();
    await saveDraft(user);
    h.post.mockRejectedValueOnce(httpError(409, 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST'));
    await verifyClaim(user);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveAttribute('data-error-kind', 'conflict');
    await user.click(screen.getByRole('button', { name: 'Reload editor' }));
    expect(screen.queryByRole('button', { name: 'Reload editor' })).toBeNull();
    expect(screen.getByTestId('story-draft-saved')).toBeInTheDocument();
  });

  it('FR-008 a lost response replays the same intent id on Check status', async () => {
    const user = userEvent.setup();
    renderEditor();
    await saveDraft(user);
    h.post.mockRejectedValueOnce(networkError());
    await verifyClaim(user);
    await user.click(await screen.findByRole('button', { name: 'Check status' }));
    await waitFor(() => expect(screen.getByTestId('story-claim-status')).toHaveTextContent('confirmed by the server'));
    const claims = h.post.mock.calls.filter((c) => String(c[0]).endsWith('/claim-verifications'));
    expect(claims).toHaveLength(2);
    expect(claims[0][1].intent_id).toBe(claims[1][1].intent_id);
    expect(claims[0][1]).toEqual(claims[1][1]);
  });
});
