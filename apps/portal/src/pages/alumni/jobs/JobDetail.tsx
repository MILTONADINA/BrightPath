import { useCallback, useState } from 'react';
import { Alert, Box, Button, Divider, Stack, Typography } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import type { AlumniJobListing } from '@/lib/api/alumni-jobs';
import { HandoffNoticeDialog } from './HandoffNoticeDialog';
import { JOBS_TARGET_SX } from './JobsStateView';
import { ReportJobForm } from './ReportJobForm';
import { formatJobsDate } from './jobs-format';

/**
 * Job detail (viewer): description, company, expiry and an "Apply (opens
 * external site)" button that first shows the reviewed hand-off notice. There
 * is no status chip, no upload control and no CV or application field
 * (FR-003 / FR-004). If the posting expires while open, the next request
 * answers not-found and Apply is withdrawn (spec Edge Cases).
 */

interface Props {
  job: AlumniJobListing;
  online: boolean;
  timeZone?: string | null;
  onBack: () => void;
  onAbsent?: () => void;
}

export function JobDetail({ job, online, timeZone, onBack, onAbsent }: Props) {
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [withdrawn, setWithdrawn] = useState(false);
  const markUnavailable = useCallback(() => setWithdrawn(true), []);

  return (
    <Box component="article" aria-labelledby="alumni-job-detail-title">
      <Button startIcon={<ArrowBackIcon />} onClick={onBack} sx={{ ...JOBS_TARGET_SX, mb: 1 }}>
        Back to jobs
      </Button>
      <Typography id="alumni-job-detail-title" variant="h5" component="h2">
        {job.title}
      </Typography>
      <Typography variant="subtitle1" sx={{ mb: 1 }}>
        {job.company}
      </Typography>
      <Typography variant="body2" sx={{ mb: 2 }}>
        Open until {formatJobsDate(job.expires_at, timeZone)}
      </Typography>
      <Alert severity="info" icon={<InfoOutlinedIcon />} role="note" sx={{ mb: 2 }}>
        {job.disclaimer}
      </Alert>
      <Typography sx={{ whiteSpace: 'pre-wrap', mb: 3 }}>{job.description}</Typography>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 2 }}>
        {withdrawn ? (
          <Alert severity="warning" role="status">
            This posting is no longer available, so Apply has been removed.
          </Alert>
        ) : (
          <Button
            variant="contained"
            endIcon={<OpenInNewIcon aria-hidden />}
            onClick={() => setNoticeOpen(true)}
            disabled={!online}
            sx={JOBS_TARGET_SX}
          >
            Apply (opens external site)
          </Button>
        )}
      </Stack>
      <Divider sx={{ my: 2 }} />
      <ReportJobForm postingId={job.id} online={online} onAbsent={onAbsent} />
      {noticeOpen ? (
        <HandoffNoticeDialog
          open={noticeOpen}
          postingId={job.id}
          online={online}
          onClose={() => setNoticeOpen(false)}
          onUnavailable={markUnavailable}
          onAbsent={onAbsent}
        />
      ) : null}
    </Box>
  );
}
