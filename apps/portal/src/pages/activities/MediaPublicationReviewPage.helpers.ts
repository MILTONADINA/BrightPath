import type { MediaReviewTarget } from './MediaPublicationReviewPage';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Resolves the one media object and one learner under review from the URL. */
export function resolveMediaReviewTarget(
  mediaObjectId: string | null | undefined,
  learnerId: string | null | undefined,
): MediaReviewTarget {
  const media = mediaObjectId?.trim() ?? '';
  const learner = learnerId?.trim() ?? '';
  if (!media) return { ok: false, error: { kind: 'MISSING_MEDIA_OBJECT' } };
  if (!learner) return { ok: false, error: { kind: 'MISSING_LEARNER' } };
  if (!UUID_PATTERN.test(media)) return { ok: false, error: { kind: 'MALFORMED_ID', field: 'mediaObjectId' } };
  if (!UUID_PATTERN.test(learner)) return { ok: false, error: { kind: 'MALFORMED_ID', field: 'learnerId' } };
  return { ok: true, mediaObjectId: media, learnerId: learner };
}
