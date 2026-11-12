/**
 * Media publication review route (US-03.6, BP-ACTIVITY-MEDIA-PUBLISH-001;
 * feature 03 Screen Requirements and Design system: "publication screens are
 * separate routes behind their own capability so they never appear in a
 * coordinator's default navigation"). Mounted at
 * /activities/media-publications/review/:mediaObjectId?learnerId=<uuid>.
 * It is not linked from any navigation.
 *
 * Deny by default (INV-TRUTH-003, FR-007): the panel receives the empty
 * NO_ENABLED_ACTIVITY_OPERATIONS set and no review-facts loader, so it shows
 * "review facts unavailable" and renders no publish or withdraw control. No
 * image is fetched or rendered here.
 *
 * OPEN QUESTIONS (not invented here; both stay deny-by-default):
 * - US-03.6: the spec names no client-readable source for the release
 *   profile's enabled operation set (ADR-007 / LB-09 pending).
 * - US-03.6: the spec names no GET endpoint returning the consent state,
 *   audience and scan state read at open time, so no loadReviewFacts exists.
 * - US-03.6: no role capability route root admits /activities/*, and the
 *   publication capability has no grant (OWNER-GRANT-001 undecided), so
 *   RBACRoute denies this route for every role today.
 */
import { useParams, useSearchParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { NO_ENABLED_ACTIVITY_OPERATIONS } from './activitiesApi';
import MediaPublicationReviewPanel from './MediaPublicationReviewPanel';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type MediaReviewTargetError =
  | { kind: 'MISSING_MEDIA_OBJECT' }
  | { kind: 'MISSING_LEARNER' }
  | { kind: 'MALFORMED_ID'; field: 'mediaObjectId' | 'learnerId' };

export type MediaReviewTarget =
  | { ok: true; mediaObjectId: string; learnerId: string }
  | { ok: false; error: MediaReviewTargetError };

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

const ERROR_TEXT: Record<MediaReviewTargetError['kind'], string> = {
  MISSING_MEDIA_OBJECT: 'No image was chosen for review. Open this screen from a specific image.',
  MISSING_LEARNER: 'No learner was chosen for review. Open this screen for one learner in the image.',
  MALFORMED_ID: 'The image or learner reference in this link is not valid.',
};

export default function MediaPublicationReviewPage() {
  const params = useParams<{ mediaObjectId: string }>();
  const [search] = useSearchParams();
  const target = resolveMediaReviewTarget(
    params.mediaObjectId ?? search.get('mediaObjectId'),
    search.get('learnerId'),
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, p: 2 }}>
      <Typography variant="h5" component="h1">
        Image publication review
      </Typography>
      {target.ok ? (
        <MediaPublicationReviewPanel
          key={`${target.mediaObjectId}:${target.learnerId}`}
          mediaObjectId={target.mediaObjectId}
          learnerId={target.learnerId}
          enabledOperations={NO_ENABLED_ACTIVITY_OPERATIONS}
        />
      ) : (
        <Alert severity="error" role="alert" data-error-kind={target.error.kind}>
          <AlertTitle>Review cannot open</AlertTitle>
          {ERROR_TEXT[target.error.kind]} Nothing was published.
        </Alert>
      )}
    </Box>
  );
}
