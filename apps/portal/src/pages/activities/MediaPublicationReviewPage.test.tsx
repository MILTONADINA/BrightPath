import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { backendApi } from '@/lib/api/backendApi';
import MediaPublicationReviewPage from '@/pages/activities/MediaPublicationReviewPage';
import { resolveMediaReviewTarget } from '@/pages/activities/MediaPublicationReviewPage.helpers';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: vi.fn(), post: vi.fn(), put: vi.fn() },
}));

const MEDIA = '33333333-3333-4333-8333-333333333333';
const LEARNER = '44444444-4444-4444-8444-444444444444';
const ROUTE = '/activities/media-publications/review/:mediaObjectId';

function renderAt(url: string) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path={ROUTE} element={<MediaPublicationReviewPage />} />
        <Route path="/activities/media-publications/review" element={<MediaPublicationReviewPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('US-03.6', () => {
  beforeEach(() => {
    vi.mocked(backendApi.get).mockReset();
    vi.mocked(backendApi.post).mockReset();
  });

  it('US-03.6: the mounted route opens the review for one media object and one learner with no publish control', () => {
    renderAt(`/activities/media-publications/review/${MEDIA}?learnerId=${LEARNER}`);

    expect(screen.getByRole('heading', { name: 'Image publication review', level: 1 })).toBeTruthy();
    expect(screen.getByText('Not published')).toBeTruthy();
    expect(screen.getByText(/Review facts are unavailable/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /publish|withdraw/i })).toBeNull();
    expect(screen.queryByRole('img')).toBeNull();
    expect(backendApi.get).not.toHaveBeenCalled();
    expect(backendApi.post).not.toHaveBeenCalled();
  });

  it('US-03.6: a missing learner shows a typed error and renders no review panel', () => {
    renderAt(`/activities/media-publications/review/${MEDIA}`);

    const alert = screen.getByRole('alert');
    expect(alert.getAttribute('data-error-kind')).toBe('MISSING_LEARNER');
    expect(screen.getByText(/No learner was chosen for review/)).toBeTruthy();
    expect(screen.queryByText('Not published')).toBeNull();
    expect(backendApi.post).not.toHaveBeenCalled();
  });

  it('US-03.6: a missing media object shows a typed error', () => {
    renderAt(`/activities/media-publications/review?learnerId=${LEARNER}`);

    expect(screen.getByRole('alert').getAttribute('data-error-kind')).toBe('MISSING_MEDIA_OBJECT');
    expect(screen.queryByRole('button', { name: /publish/i })).toBeNull();
  });

  it('US-03.6: malformed identifiers are refused before any panel renders', () => {
    expect(resolveMediaReviewTarget('not-a-uuid', LEARNER)).toEqual({
      ok: false,
      error: { kind: 'MALFORMED_ID', field: 'mediaObjectId' },
    });
    expect(resolveMediaReviewTarget(MEDIA, 'x')).toEqual({
      ok: false,
      error: { kind: 'MALFORMED_ID', field: 'learnerId' },
    });
    expect(resolveMediaReviewTarget(MEDIA, LEARNER)).toEqual({
      ok: true,
      mediaObjectId: MEDIA,
      learnerId: LEARNER,
    });
  });
});
