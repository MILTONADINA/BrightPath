/**
 * Batch status banners (FR-002): success ONLY when every item committed;
 * otherwise a completed-with-failures warning with counts. Progress, paused,
 * status-unknown and resume-after-reload states each offer Resume, which
 * continues the same batch with the same intent.
 */
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import LinearProgress from '@mui/material/LinearProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { learnerBatchOutcomeOf } from '@/lib/api/learner-batches';
import type { RosterBatchFlow } from './useRosterBatchFlow';
import type { RosterBatchT } from './roster-batch.strings';

const targetSx = { minBlockSize: 48 } as const;

interface Props {
  flow: RosterBatchFlow;
  online: boolean;
  t: RosterBatchT;
  onCancelRequest: () => void;
}

function ResumeButton({ onClick, disabled, t }: { onClick: () => void; disabled: boolean; t: RosterBatchT }) {
  return (
    <Button color="inherit" variant="outlined" onClick={onClick} disabled={disabled} sx={targetSx}>
      {t('resume')}
    </Button>
  );
}

export function RosterBatchStatus({ flow, online, t, onCancelRequest }: Props) {
  const { phase, summary, error, resumeOffered } = flow;
  const outcome = learnerBatchOutcomeOf(summary);
  const done = outcome.total - outcome.pending;

  return (
    <Stack spacing={2}>
      {!online && (
        <Alert severity="warning" role="alert">
          <AlertTitle>{t('offline')}</AlertTitle>
          {t('offlineBody')}
        </Alert>
      )}
      {error && !error.transport && (
        <Alert severity="error" role="alert">
          <AlertTitle>{t('errorTitle')}</AlertTitle>
          {error.code ? t('errorCode', { code: error.code }) : null}
        </Alert>
      )}
      {error?.transport && online && (
        <Alert severity="warning" role="alert">
          {t('validateRetrySafe')}
        </Alert>
      )}
      {phase === 'unknown' && (
        <Alert severity="warning" role="alert" action={<ResumeButton onClick={() => void flow.refresh()} disabled={!online} t={t} />}>
          <AlertTitle>{t('unknownTitle')}</AlertTitle>
          {t('unknownBody')}
        </Alert>
      )}
      {phase === 'paused' && (
        <Alert severity="info" action={<ResumeButton onClick={() => void flow.refresh()} disabled={!online} t={t} />}>
          <AlertTitle>{t('pausedTitle')}</AlertTitle>
          {t('pausedBody')}
        </Alert>
      )}
      {resumeOffered && phase === 'idle' && summary && (
        <Alert severity="info" action={<ResumeButton onClick={() => void flow.commit()} disabled={!online} t={t} />}>
          <AlertTitle>{t('resumeOfferTitle')}</AlertTitle>
          {t('resumeOfferBody', { done, total: outcome.total })}
        </Alert>
      )}
      {phase === 'committing' && summary && (
        <Box>
          <LinearProgress
            variant="determinate"
            value={outcome.total > 0 ? (done / outcome.total) * 100 : 0}
            aria-label={t('committing')}
          />
          <Stack direction="row" spacing={2} alignItems="center" sx={{ mt: 1 }} useFlexGap flexWrap="wrap">
            <Typography variant="body2" role="status" aria-live="polite">
              {t('processing', { done, total: outcome.total })}
            </Typography>
            <Button color="inherit" onClick={onCancelRequest} sx={{ ...targetSx, marginInlineStart: 'auto' }}>
              {t('cancelBatch')}
            </Button>
          </Stack>
        </Box>
      )}
      {outcome.verdict === 'validated' && phase !== 'committing' && (
        <Alert severity="info" role="status">
          <AlertTitle>{t('validatedTitle')}</AlertTitle>
          {t('validatedBody', { ready: outcome.pending, attention: outcome.attention })}
        </Alert>
      )}
      {outcome.fullyCommitted && (
        <Alert severity="success" role="status">
          <AlertTitle>{t('successTitle', { total: outcome.total })}</AlertTitle>
        </Alert>
      )}
      {outcome.verdict === 'completed_with_failures' && (
        <Alert severity="warning" role="status" data-testid="roster-batch-failures-banner">
          <AlertTitle>{t('failuresTitle', { saved: outcome.saved, attention: outcome.attention })}</AlertTitle>
          {t('failuresBody', { attention: outcome.attention })}{' '}
          {t('savedSafeBody', { saved: outcome.saved })}
        </Alert>
      )}
      {outcome.verdict === 'cancelled' && (
        <Alert severity="info" role="status">
          <AlertTitle>{t('cancelledTitle')}</AlertTitle>
          {t('cancelledBody', { saved: outcome.saved })}
        </Alert>
      )}
    </Stack>
  );
}
