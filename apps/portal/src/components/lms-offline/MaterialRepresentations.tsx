/**
 * Media representations for one material (feature 69, US-69.4, FR-004,
 * FR-005, FR-006, FR-008).
 *
 * - The server chooses the representation from measured compatibility; the
 *   portal only reports the decoders it can confidently play.
 * - "Read the transcript" is always present, so essential content never
 *   requires watching video.
 * - No player is rendered here and nothing auto-plays, so there is never a
 *   blank player; any video or download is opt-in and is preceded by a
 *   data-cost warning showing the actual object size.
 * - A disabled operation or an out-of-scope material shows one neutral text.
 */
import { useMemo } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';
import {
  useLmsMaterialRepresentations,
  type LmsOfflineRepresentation,
} from '@/hooks/useLmsOfflineContent';
import { LMS_OFFLINE_COPY } from './lms-offline-copy';
import { toLmsOfflineError } from './lms-offline-errors';
import { formatBytes, probeDecoders, type CanPlay } from './media-probe';
import {
  LmsOfflineErrorState,
  LmsOfflineNeutral,
  LmsOfflineSkeleton,
} from './LmsOfflineStates';
import { lmsTouchTarget } from './LmsOfflineStates.helpers';

export interface MaterialRepresentationsProps {
  materialId: string;
  /** Opens the text or transcript alternative for the returned reference. */
  onReadTranscript?: (textAlternativeRef: string) => void;
  /**
   * Explanation shown under the disabled transcript control when the server
   * reports a transcript reference but the caller has no way to open it.
   * Defaults to the generic "not available yet" text.
   */
  transcriptPendingText?: string;
  /** Starts the chosen video after the learner has seen the data-cost note. */
  onContinueWithVideo?: (representationId: string) => void;
  /** Starts a download the server offered, after the data-cost note. */
  onDownload?: (representationId: string) => void;
  /** Test seam for the decoder probe. */
  canPlay?: CanPlay | null;
}

function describe(rep: LmsOfflineRepresentation): string {
  return `${rep.codec.toUpperCase()} (${rep.container}), ${formatBytes(rep.byte_size)}`;
}

export function MaterialRepresentations({
  materialId,
  onReadTranscript,
  transcriptPendingText,
  onContinueWithVideo,
  onDownload,
  canPlay,
}: MaterialRepresentationsProps) {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  const decoders = useMemo(
    () => (canPlay === undefined ? probeDecoders() : probeDecoders(canPlay)),
    [canPlay],
  );
  const query = useLmsMaterialRepresentations(materialId, organizationId, decoders);

  const headingId = `lms-media-${materialId}-heading`;
  const costId = `lms-media-${materialId}-cost`;
  const downloadCostId = `lms-media-${materialId}-download-cost`;
  const transcriptNoteId = `lms-media-${materialId}-transcript-note`;

  if (!organizationId) {
    return <LmsOfflineNeutral text={LMS_OFFLINE_COPY.notAvailable} testId="lms-offline-not-available" />;
  }
  if (query.isLoading) {
    return <LmsOfflineSkeleton label={LMS_OFFLINE_COPY.mediaLoading} />;
  }
  if (query.isError || !query.data) {
    return (
      <LmsOfflineErrorState
        error={toLmsOfflineError(query.error)}
        onRetry={() => void query.refetch()}
      />
    );
  }

  const data = query.data;
  const items = Array.isArray(data.items) ? data.items : [];
  const chosen = items.find((r) => r.id === data.chosen_id) ?? null;
  const transcriptRef = data.text_alternative_ref;
  const transcriptReady = !!transcriptRef && typeof onReadTranscript === 'function';

  return (
    <Box
      component="section"
      aria-labelledby={headingId}
      data-testid="material-representations"
      sx={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}
    >
      <Typography id={headingId} component="h2" variant="h6">
        {LMS_OFFLINE_COPY.mediaTitle}
      </Typography>

      {/* Essential content is always reachable without video (FR-008). */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, alignItems: 'flex-start' }}>
        <Button
          variant="contained"
          data-testid="read-transcript"
          disabled={!transcriptReady}
          aria-describedby={transcriptReady ? undefined : transcriptNoteId}
          onClick={() => transcriptRef && onReadTranscript?.(transcriptRef)}
          sx={lmsTouchTarget}
        >
          {LMS_OFFLINE_COPY.readTranscript}
        </Button>
        {!transcriptReady && (
          <Typography id={transcriptNoteId} variant="body2" color="text.secondary">
            {transcriptRef && transcriptPendingText
              ? transcriptPendingText
              : LMS_OFFLINE_COPY.transcriptUnavailable}
          </Typography>
        )}
      </Box>

      {items.length === 0 ? (
        <LmsOfflineNeutral text={LMS_OFFLINE_COPY.mediaEmpty} />
      ) : (
        <List aria-label={LMS_OFFLINE_COPY.mediaTitle} dense={false} sx={{ py: 0 }}>
          {items.map((rep) => (
            <ListItem
              key={rep.id}
              data-testid={`representation-${rep.id}`}
              sx={{ minHeight: 48, flexWrap: 'wrap', gap: 1, px: 0, overflowWrap: 'anywhere' }}
            >
              <Typography component="span" variant="body1">{describe(rep)}</Typography>
              <Typography component="span" variant="body2" color="text.secondary">
                {rep.id === chosen?.id
                  ? LMS_OFFLINE_COPY.chosenFormat
                  : rep.measured_compatible
                    ? ''
                    : LMS_OFFLINE_COPY.notCompatible}
              </Typography>
            </ListItem>
          ))}
        </List>
      )}

      {items.length > 0 && !chosen && (
        <Typography variant="body1" data-testid="media-no-compatible">
          {LMS_OFFLINE_COPY.mediaNoCompatible}
        </Typography>
      )}

      {chosen && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, alignItems: 'flex-start' }}>
          <Typography id={costId} variant="body1" data-testid="media-data-cost">
            {LMS_OFFLINE_COPY.dataCost(formatBytes(chosen.byte_size))}
          </Typography>
          {onContinueWithVideo && (
            <Button
              variant="outlined"
              aria-describedby={costId}
              onClick={() => onContinueWithVideo(chosen.id)}
              sx={lmsTouchTarget}
            >
              {LMS_OFFLINE_COPY.continueWithVideo}
            </Button>
          )}
        </Box>
      )}

      {chosen && data.download_offered && onDownload && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, alignItems: 'flex-start' }}>
          <Typography id={downloadCostId} variant="body1" data-testid="media-download-cost">
            {LMS_OFFLINE_COPY.downloadCost(formatBytes(chosen.byte_size))}
          </Typography>
          <Button
            variant="outlined"
            aria-describedby={downloadCostId}
            onClick={() => onDownload(chosen.id)}
            sx={lmsTouchTarget}
          >
            {LMS_OFFLINE_COPY.download}
          </Button>
        </Box>
      )}
    </Box>
  );
}

export default MaterialRepresentations;
