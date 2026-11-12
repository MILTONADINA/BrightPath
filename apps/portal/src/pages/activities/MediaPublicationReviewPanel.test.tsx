import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { backendApi } from '@/lib/api/backendApi';
import MediaPublicationReviewPanel from '@/pages/activities/MediaPublicationReviewPanel';
import type { ActivityOperationId } from '@/pages/activities/activitiesApi';
import type { PublicationReviewFacts } from '@/pages/activities/publicationReview';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: vi.fn(), post: vi.fn(), put: vi.fn() },
}));

const MEDIA = '33333333-3333-4333-8333-333333333333';
const LEARNER = '44444444-4444-4444-8444-444444444444';
const PUBLICATION = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const usable: PublicationReviewFacts = {
  consent_state: 'CURRENT',
  audience: 'guardians_of_participants',
  read_at: '2026-11-12T08:00:00Z',
  scan_state: 'CLEAN',
};
const all = new Set<ActivityOperationId>(['ACTIVITY_MEDIA_PUBLISH', 'ACTIVITY_MEDIA_WITHDRAW']);

function renderPanel(facts?: PublicationReviewFacts, extra: Record<string, unknown> = {}) {
  return render(
    <MediaPublicationReviewPanel
      mediaObjectId={MEDIA}
      learnerId={LEARNER}
      enabledOperations={all}
      loadReviewFacts={facts ? () => Promise.resolve(facts) : undefined}
      {...extra}
    />,
  );
}

describe('US-03.6 media publication review screen', () => {
  beforeEach(() => {
    vi.mocked(backendApi.post).mockReset();
  });

  it('US-03.6: with the operations disabled nothing can publish and no image is fetched or rendered', () => {
    const { container } = render(<MediaPublicationReviewPanel mediaObjectId={MEDIA} learnerId={LEARNER} />);

    expect(screen.getByText('Not published')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /publish|withdraw/i })).toBeNull();
    expect(container.querySelector('img')).toBeNull();
    expect(backendApi.get).not.toHaveBeenCalled();
  });

  it('US-03.6: an unusable scan state shown at review keeps the publish control absent', async () => {
    renderPanel({ ...usable, scan_state: 'PENDING' });

    expect(await screen.findByText('Scan pending')).toBeTruthy();
    expect(screen.getByText('Consent current')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Publish image' })).toBeNull();
  });

  it.each([
    ['ACTIVITY.PUBLICATION.CONSENT_REVOKED', 'Consent changed since review'],
    ['ACTIVITY.PUBLICATION.AUDIENCE_WIDENED', 'Audience is wider than consent allows'],
    ['ACTIVITY.MEDIA.SCAN_UNUSABLE', 'Image cannot be used'],
  ])('US-03.6: a commit-time %s denial blocks publication and keeps the private copy', async (code, title) => {
    vi.mocked(backendApi.post).mockRejectedValue({ response: { status: 422, data: { error: { code } } } });
    renderPanel(usable);

    fireEvent.click(await screen.findByRole('button', { name: 'Publish image' }));

    expect(await screen.findByText(title)).toBeTruthy();
    expect(screen.getByText('Not published')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Publish image' })).toBeNull();
    const [path, body, config] = vi.mocked(backendApi.post).mock.calls[0] as unknown as [
      string,
      Record<string, string>,
      { headers: Record<string, string> },
    ];
    expect(path).toBe('/activities/media-publications');
    expect(body).toEqual({
      media_object_id: MEDIA,
      learner_id: LEARNER,
      audience: 'guardians_of_participants',
      intent_id: expect.any(String),
    });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('US-03.6: withdrawing a published image requires a reason', async () => {
    vi.mocked(backendApi.post).mockResolvedValue({
      data: { media_publication_id: PUBLICATION, state: 'WITHDRAWN' },
    } as never);
    renderPanel(undefined, { publicationId: PUBLICATION, publicationState: 'PUBLISHED' });

    fireEvent.click(screen.getByRole('button', { name: 'Withdraw image' }));
    expect(screen.getByRole('button', { name: 'Withdraw' })).toHaveProperty('disabled', true);
    fireEvent.change(screen.getByLabelText(/Reason for withdrawal/), { target: { value: 'Consent withdrawn' } });
    fireEvent.click(screen.getByRole('button', { name: 'Withdraw' }));

    await waitFor(() => expect(screen.getByText('Image withdrawn')).toBeTruthy());
    expect(vi.mocked(backendApi.post).mock.calls[0][0]).toBe(
      `/activities/media-publications/${PUBLICATION}/withdraw`,
    );
  });
});
