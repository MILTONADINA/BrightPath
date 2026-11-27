/**
 * US-64.4 lateness facts panel for one attempt. Shows every fact version newest first, with
 * the originals retained: the authoritative school-local receipt instant (server-rendered),
 * the assignment version, the extension/accommodation version in force, the classification
 * (ON_TIME / LATE / WITHIN_EXTENSION / REVIEW_REQUIRED), the review state and outcome.
 * A lateness fact is never a mark and never a penalty or misconduct record (FR-011, FR-012).
 * Online-only: offline shows an explicit state and nothing is read from a cache or saved.
 */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import RateReviewIcon from '@mui/icons-material/RateReview';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  type JourneyLatenessFactVersion,
  sortFactsNewestFirst,
  useLatenessFacts,
} from '@/hooks/queries/useLmsAssignmentJourneyLateness';
import { JourneyStatusChip, LatenessChip } from '../JourneyChips';
import { labelFor } from '../journeyLabels';
import { JourneyEmptyState, JourneyErrorNotice, JourneyLoadingSkeleton, JourneyOfflineNotice } from '../JourneyStateNotice';
import { REVIEW_STATE_LABELS, reviewOutcomeLabel } from './latenessLabels';

interface LatenessFactsPanelProps {
  attemptId: string | null;
  learnerName?: string;
  /** Opens the typed review for the fact in force; offered only while its review is OPEN. */
  onReview?: (fact: JourneyLatenessFactVersion) => void;
  enabled?: boolean;
}

function FactRow({ fact, current }: { fact: JourneyLatenessFactVersion; current: boolean }) {
  const id = `lateness-fact-${fact.factVersion}`;
  return (
    <Box component="li" aria-labelledby={id} sx={{ listStyle: 'none', py: 1.5, borderTop: current ? 0 : 1, borderColor: 'divider' }}>
      <Stack direction="row" sx={{ alignItems: 'baseline', justifyContent: 'space-between' }}>
        <Typography id={id} variant="subtitle2" component="h3">
          Fact version {fact.factVersion}
          {current ? ' (in force)' : ' (original kept)'}
        </Typography>
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
          Recorded {new Date(fact.recordedAt).toLocaleString()}
        </Typography>
      </Stack>
      <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: 'max-content 1fr', columnGap: 2, rowGap: 0.5, my: 1 }}>
        <Typography component="dt" variant="body2" sx={{ color: 'text.secondary' }}>Received (school time)</Typography>
        <Typography component="dd" variant="body2" sx={{ m: 0 }}>{fact.schoolLocalReceipt}</Typography>
        <Typography component="dt" variant="body2" sx={{ color: 'text.secondary' }}>Assignment version</Typography>
        <Typography component="dd" variant="body2" sx={{ m: 0 }}>
          {fact.versionNo !== null ? `Version ${fact.versionNo}` : 'Version recorded by the server'}
        </Typography>
        <Typography component="dt" variant="body2" sx={{ color: 'text.secondary' }}>Extension in force</Typography>
        <Typography component="dd" variant="body2" sx={{ m: 0 }}>
          {fact.extensionVersion !== null ? `Extension version ${fact.extensionVersion}` : 'None'}
        </Typography>
        <Typography component="dt" variant="body2" sx={{ color: 'text.secondary' }}>Review outcome</Typography>
        <Typography component="dd" variant="body2" sx={{ m: 0 }}>
          {reviewOutcomeLabel(fact.reviewOutcome)}
          {fact.reasonCode ? ` · reason ${fact.reasonCode}` : ''}
        </Typography>
      </Box>
      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
        <LatenessChip lateness={fact.classification} />
        <JourneyStatusChip prefix="Review" label={labelFor(REVIEW_STATE_LABELS, fact.reviewState)} />
      </Stack>
    </Box>
  );
}

export function LatenessFactsPanel({ attemptId, learnerName, onReview, enabled = true }: LatenessFactsPanelProps) {
  const online = useOnlineStatus();
  const facts = useLatenessFacts(attemptId, enabled && online);
  const versions = sortFactsNewestFirst(facts.data?.data ?? []);
  const inForce = versions[0];

  return (
    <Box role="region" aria-labelledby="lateness-facts-title">
      <Typography id="lateness-facts-title" variant="h6" component="h2">
        Lateness facts{learnerName ? ` — ${learnerName}` : ''}
      </Typography>
      <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>
        These are facts recorded by the server. They never change the mark. A review or an extension adds a new
        version; earlier versions stay here.
      </Typography>
      {!online && <JourneyOfflineNotice />}
      {online && facts.isLoading && <JourneyLoadingSkeleton rows={2} label="Loading lateness facts" />}
      {online && facts.error && (
        <JourneyErrorNotice
          error={facts.error}
          onRetry={() => void facts.refetch()}
          fallbackTitle="Could not load lateness facts"
          copy={{ notFound: 'No lateness facts you can see exist for this submission.' }}
        />
      )}
      {online && facts.data && versions.length === 0 && <JourneyEmptyState message="No lateness facts recorded yet" />}
      {online && versions.length > 0 && (
        <>
          {onReview && inForce?.reviewState === 'OPEN' && (
            <Button
              variant="contained"
              size="small"
              startIcon={<RateReviewIcon aria-hidden />}
              onClick={() => onReview(inForce)}
              sx={{ mb: 1 }}
            >
              Record review outcome
            </Button>
          )}
          <Box component="ul" aria-label="Lateness fact versions, newest first" sx={{ p: 0, m: 0 }}>
            {versions.map((fact, index) => (
              <FactRow key={fact.factVersion} fact={fact} current={index === 0} />
            ))}
          </Box>
        </>
      )}
    </Box>
  );
}
