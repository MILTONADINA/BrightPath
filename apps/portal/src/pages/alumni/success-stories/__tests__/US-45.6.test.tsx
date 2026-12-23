// US-45.6 (AC BP-BLUEPRINT-0719-AC-001): a mentorship outcome cannot become a
// public success story. Portal half of the acceptance scenario: mentorship
// consent is never an input, publication denies without claim/subject
// authority, a verified story publishes only exact approved fields to its
// audience until expiry, and a subject withdrawal stops new disclosure while
// the record is kept. Authored, not run this round (owner order 2026-11-10).

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const h = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn(), online: { value: true } }));
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...a: unknown[]) => h.get(...a), post: (...a: unknown[]) => h.post(...a) },
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => h.online.value }));

import { classifyStoryError, storyErrorText } from '../story-errors';
import { EMPTY_SETTINGS, publishBlockers, withDraft } from '../story-state';
import {
  STORY_ID,
  SUBJECT_ID,
  chooseSettings,
  happyBackend,
  httpError,
  openPreview,
  recordAuthority,
  renderEditor,
  saveDraft,
  verifyClaim,
} from './story-fixtures';

const draft = {
  id: STORY_ID,
  subject_alumni_id: SUBJECT_ID,
  headline: 'Mentorship outcome',
  body: 'Completed the programme.',
  state: 'DRAFT',
  version: 1,
};

beforeEach(() => {
  h.post.mockReset();
  h.get.mockReset();
  h.online.value = true;
  h.post.mockImplementation(happyBackend());
});

describe('US-45.6 success stories need editorial and subject authority', () => {
  it('US-45.6 mentorship participation grants no editorial or media permission (stated plainly)', () => {
    renderEditor();
    expect(screen.getByTestId('story-no-mentorship-authority')).toHaveTextContent(
      'consenting to mentorship, gives no permission to publish a story or any media',
    );
  });

  it('US-45.6 without claim verification and subject authority the publish operation is blocked', () => {
    const editor = withDraft(draft);
    const blockers = publishBlockers(
      editor,
      { ...EMPTY_SETTINGS, audience: 'PUBLIC', fields: ['HEADLINE'], expiryDate: '2099-01-31' },
      new Date('2026-11-12T00:00:00Z'),
    );
    expect(blockers).toContain('The server has not confirmed a claim verification for this version.');
    expect(blockers).toContain('The server has not confirmed a current subject consent or lawful basis.');
  });

  it('US-45.6 a server publication denial is explained without raw server text', () => {
    const e = classifyStoryError(
      httpError(403, 'ALUMNI.STORY.PUBLICATION_DENIED', { reason: 'SUBJECT_AUTHORITY_MISSING' }),
    );
    expect(e.kind).toBe('publication-denied');
    expect(storyErrorText(e)).toContain('Mentorship consent does not count');
    // The fixture's raw server message ('x') is never the displayed text.
    expect(storyErrorText(e)).not.toBe('x');
  });

  it('US-45.6 a server denial at publish is shown on the publish step', async () => {
    const user = userEvent.setup();
    const happy = happyBackend();
    h.post.mockImplementation(async (url: string, body: Record<string, unknown>, cfg?: unknown) => {
      if (url.endsWith('/publications')) {
        throw httpError(403, 'ALUMNI.STORY.PUBLICATION_DENIED', { reason: 'CLAIM_NOT_VERIFIED' });
      }
      return happy(url, body, cfg);
    });
    renderEditor();
    await saveDraft(user);
    await verifyClaim(user);
    await recordAuthority(user, ['Headline']);
    await chooseSettings(user, ['Headline']);
    await openPreview(user);
    await user.click(screen.getByRole('button', { name: 'Publish story' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveAttribute('data-error-kind', 'publication-denied');
    expect(alert).toHaveTextContent('Record a claim verification first');
    expect(screen.queryByTestId('story-published')).toBeNull();
  });

  it('US-45.6 a verified story publishes only exact approved fields to its audience until expiry, then the subject withdraws', async () => {
    const user = userEvent.setup();
    renderEditor();
    await saveDraft(user);
    await verifyClaim(user);
    await recordAuthority(user, ['Name', 'Headline']);
    await chooseSettings(user, ['Headline'], 'School community');
    await openPreview(user);
    const preview = screen.getByTestId('story-preview');
    expect(within(preview).queryByText('Name')).toBeNull();
    expect(within(preview).getByText('Headline')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Publish story' }));
    expect(await screen.findByTestId('story-published')).toHaveTextContent('School community');

    const pub = h.post.mock.calls.find((c) => String(c[0]).endsWith('/publications'))!;
    expect(pub[1]).toMatchObject({ audience: 'SCHOOL_COMMUNITY', fields: ['HEADLINE'] });
    expect(pub[1].expires_at).toEqual(expect.any(String));
    expect(Object.keys(pub[1]).sort()).toEqual(['audience', 'expires_at', 'fields', 'intent_id']);

    await user.click(screen.getByRole('button', { name: 'Withdraw or correct' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByLabelText('Withdraw the story permanently'));
    await user.click(within(dialog).getByRole('button', { name: 'Confirm' }));
    await waitFor(() =>
      expect(screen.getByTestId('story-state')).toHaveTextContent('Withdrawn: no new disclosure. The record is kept.'),
    );
    expect(screen.queryByTestId('story-published')).toBeNull();
    await openPreview(user);
    expect(screen.getByRole('button', { name: 'Publish story' })).toBeDisabled();
    expect(screen.getByTestId('story-publish-blockers')).toHaveTextContent('withdrawn');
  });

  it('US-45.6 no request ever carries a mentorship identifier or consent', async () => {
    const user = userEvent.setup();
    renderEditor();
    await saveDraft(user);
    await verifyClaim(user);
    await recordAuthority(user, ['Headline']);
    expect(h.post.mock.calls.length).toBeGreaterThan(0);
    for (const [, body] of h.post.mock.calls) {
      expect(JSON.stringify(body)).not.toMatch(/mentor/i);
    }
  });
});
