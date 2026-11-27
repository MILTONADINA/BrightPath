/**
 * One pseudonymous mark: moderation status, board approval, publish (disabled
 * until moderated and board-approved, or when the grading policy is missing),
 * correction flow and the separate decision panel.
 */
import { useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  Divider,
  FormControlLabel,
  Stack,
  Typography,
} from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import PublishedWithChangesIcon from '@mui/icons-material/PublishedWithChanges';
import {
  boardApproveTertiaryExamMark,
  moderateTertiaryExamMark,
  publishTertiaryExamMark,
  type TertiaryExamApiError,
} from '@/lib/api/tertiary-exams-results';
import { ResultsCorrectionDialog } from './ResultsCorrectionDialog';
import { ResultsDecisionPanel } from './ResultsDecisionPanel';
import { ResultsIntentButton } from './ResultsIntentButton';
import {
  MODERATION_STATUS_LABEL,
  moderationStatus,
  publishBlock,
  PUBLISH_BLOCK_TEXT,
  type ResultsAction,
  type ResultsRow,
} from './results-state';

interface Props {
  row: ResultsRow;
  policyMissing: boolean;
  dispatch: (action: ResultsAction) => void;
  onError: (error: TertiaryExamApiError) => void;
}

const STATUS_ICON = {
  unmoderated: <HourglassEmptyIcon />,
  moderated: <HourglassEmptyIcon />,
  board_approved: <CheckCircleIcon />,
  published: <PublishedWithChangesIcon />,
} as const;

export function ResultsMarkCard({ row, policyMissing, dispatch, onError }: Props) {
  const [noConflict, setNoConflict] = useState(false);
  const [correcting, setCorrecting] = useState(false);
  const status = moderationStatus(row);
  const block = publishBlock(row, policyMissing);
  const markId = row.markId;

  return (
    <Card variant="outlined" component="article" aria-label={`Script ${row.entry?.script_pseudonym ?? markId}`}>
      <CardContent>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} justifyContent="space-between">
          <Box>
            <Typography variant="subtitle1" component="h3">
              Script {row.entry?.script_pseudonym ?? 'pseudonym not loaded'}
            </Typography>
            {row.entry ? (
              <Typography variant="body2">
                Mark {row.entry.mark} · version {row.entry.mark_version} · rubric {row.entry.rubric_ref} ·
                examined version {row.entry.examined_version_ref}
              </Typography>
            ) : (
              <Typography variant="body2" color="text.secondary">
                Opened by mark id; details are not available on this screen.
              </Typography>
            )}
          </Box>
          <Chip icon={STATUS_ICON[status]} label={MODERATION_STATUS_LABEL[status]} variant="outlined" />
        </Stack>

        <FormControlLabel
          sx={{ mt: 1 }}
          control={<Checkbox checked={noConflict} onChange={(e) => setNoConflict(e.target.checked)} />}
          label="I have no conflict of interest with this script or learner"
        />
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mt: 1 }} flexWrap="wrap">
          <ResultsIntentButton
            variant="outlined"
            disabled={!noConflict || row.moderation !== null || policyMissing}
            run={(intentId) => moderateTertiaryExamMark(intentId, markId)}
            onDone={(approval) => dispatch({ type: 'moderated', markId, approval })}
            onError={onError}
          >
            Record moderation
          </ResultsIntentButton>
          <ResultsIntentButton
            variant="outlined"
            disabled={!noConflict || row.moderation === null || row.board !== null || policyMissing}
            run={(intentId) => boardApproveTertiaryExamMark(intentId, markId)}
            onDone={(approval) => dispatch({ type: 'board', markId, approval })}
            onError={onError}
          >
            Record board approval
          </ResultsIntentButton>
          <ResultsIntentButton
            variant="contained"
            disabled={block !== null}
            aria-describedby={block ? `publish-block-${markId}` : undefined}
            busyLabel="Publishing…"
            run={(intentId) => publishTertiaryExamMark(intentId, markId)}
            onDone={(version) => dispatch({ type: 'published', markId, version })}
            onError={onError}
          >
            Publish result
          </ResultsIntentButton>
        </Stack>
        {block && (
          <Typography id={`publish-block-${markId}`} variant="body2" sx={{ mt: 1 }}>
            {PUBLISH_BLOCK_TEXT[block]}
          </Typography>
        )}

        {row.published && (
          <Box sx={{ mt: 2 }}>
            <Divider sx={{ mb: 1 }} />
            <Typography variant="body2">
              Published version {row.published.result_version}
              {row.published.supersedes_id ? ' (correction)' : ''}
            </Typography>
            {row.corrections.map((c) => (
              <Typography key={c.id} variant="body2" color="text.secondary">
                Correction v{c.result_version}: {c.correction_reason} · Transcript source:{' '}
                <Box component="span" sx={{ fontFamily: 'monospace' }}>{c.transcript_source_ref}</Box> · GPA
                source: <Box component="span" sx={{ fontFamily: 'monospace' }}>{c.gpa_source_ref}</Box>
              </Typography>
            ))}
            <Button variant="text" sx={{ mt: 1 }} onClick={() => setCorrecting(true)}>
              Correct this result
            </Button>
            <ResultsCorrectionDialog
              open={correcting}
              versionId={row.published.id}
              onClose={() => setCorrecting(false)}
              onCorrected={(version) => dispatch({ type: 'corrected', markId, version })}
            />
          </Box>
        )}
        <Divider sx={{ my: 2 }} />
        <ResultsDecisionPanel
          versionId={row.published?.id ?? null}
          decisions={row.decisions}
          onDecided={(decision) => dispatch({ type: 'decided', markId, decision })}
        />
      </CardContent>
    </Card>
  );
}

