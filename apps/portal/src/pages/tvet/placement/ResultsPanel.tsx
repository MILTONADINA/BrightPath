/**
 * US-92.6: result versions with supersession history, the award/grade
 * projection state, publication of the latest outcome and the appeal path.
 * Only a published result with no pending appeal reaches the projection.
 * The outcome to publish is the latest recorded one, read from
 * GET /tvet/attachments/:id/outcomes (FR-012; capability-gated, deny by default).
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { fetchOutcomes, type PlacementOutcomeRecord, type PlacementResultVersion } from '@/lib/api/tvet/placement-detail';
import {
  placementDetailKeys,
  useOperationIntent,
  usePlacementResultHistory,
  usePlacementResultProjection,
  usePublishPlacementResult,
} from '@/hooks/useTvet/placementDetail';
import { OUTCOME_LABEL, PROJECTION_LABEL } from './placementCopy';
import { classifyPlacementError, type PlacementError } from './placementErrors';
import { LoadErrorView, PanelSkeleton, RefusalAlert } from './PlacementStateViews';
import { AppealSection } from './AppealSection';

export interface ResultsPanelProps {
  placementId: string;
  /** An outcome just recorded on this screen; used only until the outcome read returns. */
  sessionOutcome?: PlacementOutcomeRecord | null;
}

export const latestOutcomeKey = (id: string) => [...placementDetailKeys.all(id), 'outcomes', 'latest'] as const;

/** Visible reason publication is unavailable, or null. */
export function publishBlockReason(
  state: string | undefined,
  outcome: PlacementOutcomeRecord | null,
  outcomeReadDenied = false,
): string | null {
  if (state === 'none' || state === undefined) return 'Record an outcome before publishing a result.';
  if (state === 'appeal_pending') return 'An appeal is pending. It must be resolved before anything else is published.';
  if (state === 'published') return 'The latest outcome is already published. A change goes through an appeal.';
  if (!outcome) {
    return outcomeReadDenied
      ? 'You are not permitted to read the recorded outcome, so it cannot be published from here.'
      : 'The recorded outcome could not be read. Reload and try again.';
  }
  return null;
}

function supersessionText(v: PlacementResultVersion, all: PlacementResultVersion[]): string {
  if (!v.supersedes) return 'First result';
  const prior = all.find((x) => x.id === v.supersedes);
  const ref = prior ? `version ${prior.version_no}` : 'an earlier version';
  return v.basis === 'appeal_resolution' ? `Supersedes ${ref} after an appeal (${v.appeal_decision ?? 'decided'})` : `Supersedes ${ref}`;
}

export function ResultsPanel({ placementId, sessionOutcome = null }: ResultsPanelProps) {
  const history = usePlacementResultHistory(placementId);
  const projection = usePlacementResultProjection(placementId);
  // Only the latest outcome is published, so one row is read (bounded).
  const outcomes = useQuery({
    queryKey: latestOutcomeKey(placementId),
    queryFn: () => fetchOutcomes(placementId, { limit: 1 }),
    enabled: !!placementId,
    retry: false,
  });
  const publish = usePublishPlacementResult(placementId);
  const intent = useOperationIntent();
  const [statement, setStatement] = useState('');
  const [error, setError] = useState<PlacementError | null>(null);

  const versions = history.data?.pages?.flatMap((p) => p.items ?? []) ?? [];
  const latest = versions[0] ?? null;
  const state = projection.data?.state;
  const outcome = outcomes.data?.data?.[0] ?? sessionOutcome;
  const outcomeDenied = !!outcomes.error && classifyPlacementError(outcomes.error).kind === 'denied';
  const outcomeBlock = outcomes.isLoading && !outcome ? 'Loading the recorded outcome.' : publishBlockReason(state, outcome, outcomeDenied);
  const blocked = outcomeBlock ?? (statement.trim() === '' ? 'Write the publication statement.' : null);

  const submit = async () => {
    if (blocked || !outcome) return;
    setError(null);
    try {
      await publish.mutateAsync({
        intent_id: intent.intent,
        outcome_id: outcome.id,
        base_result_version: latest?.version_no ?? 0,
        reason: statement.trim(),
      });
      intent.renew();
      setStatement('');
    } catch (err) {
      const typed = classifyPlacementError(err);
      setError(typed);
      if (!typed.retrySameIntent) intent.renew();
    }
  };

  const reload = () => { setError(null); void history.refetch(); void projection.refetch(); void outcomes.refetch(); };

  if (history.isLoading || projection.isLoading) return <PanelSkeleton label="Loading results" />;
  const loadError = history.error ?? projection.error;
  if (loadError) return <LoadErrorView error={classifyPlacementError(loadError)} onRetry={reload} />;

  return (
    <Box component="section" aria-labelledby="placement-results-heading" sx={{ mt: 4 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap', mb: 1 }}>
        <Typography id="placement-results-heading" variant="h6" component="h2">Results</Typography>
        {state && <Chip size="small" variant="outlined" label={`Award/grade projection: ${PROJECTION_LABEL[state]}`} />}
      </Box>
      {error && <RefusalAlert error={error} onReload={reload} onRetry={() => void submit()} />}
      {versions.length === 0 ? (
        <Typography variant="body2" color="text.secondary">No result has been published. No grade or completion exists until one is.</Typography>
      ) : (
        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small">
            <caption>Published result versions, newest first. Earlier versions are kept, never overwritten.</caption>
            <TableHead>
              <TableRow>
                <TableCell component="th" scope="col">Version</TableCell>
                <TableCell component="th" scope="col">Outcome</TableCell>
                <TableCell component="th" scope="col">History</TableCell>
                <TableCell component="th" scope="col">Statement</TableCell>
                <TableCell component="th" scope="col">Published</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {versions.map((v) => (
                <TableRow key={v.id}>
                  <TableCell component="th" scope="row">{v.version_no}{v.id === latest?.id ? ' (current)' : ''}</TableCell>
                  <TableCell>{OUTCOME_LABEL[v.outcome_kind]}</TableCell>
                  <TableCell>{supersessionText(v, versions)}</TableCell>
                  <TableCell>{v.reason}</TableCell>
                  <TableCell>{v.created_at.slice(0, 10)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      )}
      {history.hasNextPage && (
        <Button onClick={() => void history.fetchNextPage()} disabled={history.isFetchingNextPage} sx={{ mt: 1, minHeight: 48 }}>
          Show older versions
        </Button>
      )}

      <Box sx={{ mt: 3 }}>
        <Typography variant="subtitle1" component="h3">Publish the latest outcome</Typography>
        {outcome && (
          <Typography variant="body2" color="text.secondary" data-testid="latest-outcome">
            Latest recorded outcome: {OUTCOME_LABEL[outcome.outcome_kind]} on {outcome.created_at.slice(0, 10)}. {outcome.reason}
          </Typography>
        )}
        <TextField
          label="Publication statement"
          value={statement}
          onChange={(e) => setStatement(e.target.value)}
          fullWidth
          multiline
          minRows={2}
          inputProps={{ maxLength: 2000 }}
          disabled={outcomeBlock !== null}
          sx={{ my: 1 }}
        />
        <Button
          variant="contained"
          onClick={() => void submit()}
          disabled={blocked !== null || publish.isPending}
          aria-describedby={blocked ? 'publish-result-reason' : undefined}
          sx={{ minHeight: 48 }}
        >
          Publish result
        </Button>
        {blocked && (
          <Typography id="publish-result-reason" variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{blocked}</Typography>
        )}
      </Box>

      <AppealSection placementId={placementId} latest={latest} projectionState={state} onReload={reload} />
    </Box>
  );
}
