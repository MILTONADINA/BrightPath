import { useCallback, useState } from 'react';
import { Box, Button, List, ListItem, ListItemText, Typography } from '@mui/material';
import FlagOutlinedIcon from '@mui/icons-material/FlagOutlined';
import { listAlumniJobReports, type AlumniJobReportItem } from '@/lib/api/alumni-jobs';
import { classifyAlumniJobsError, type AlumniJobsError } from './jobs-errors';
import { JobsStateView, JOBS_TARGET_SX } from './JobsStateView';
import { formatJobsDate } from './jobs-format';

/**
 * Append-only abuse reports for one posting (spec Screen Requirements: Jobs
 * moderation queue; GET /alumni/jobs/:id/reports, alumni.job.moderate). The
 * reporter is shown only as the per-posting pseudonym the server sends.
 * Loaded on request, keyset-paged; denied or disabled renders nothing.
 */

interface Props {
  postingId: string;
  organizationId: string;
  reportCount: number;
  online: boolean;
  timeZone?: string | null;
  onAbsent?: () => void;
}

type Status = 'closed' | 'loading' | 'ready' | 'error' | 'denied';

export function ModerationReportsList({ postingId, organizationId, reportCount, online, timeZone, onAbsent }: Props) {
  const [status, setStatus] = useState<Status>('closed');
  const [items, setItems] = useState<AlumniJobReportItem[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [error, setError] = useState<AlumniJobsError | null>(null);

  const load = useCallback(
    async (after: string | null) => {
      setStatus('loading');
      setError(null);
      try {
        const page = await listAlumniJobReports(postingId, { organization_id: organizationId, cursor: after });
        setItems((prev) => (after ? [...prev, ...page.items] : page.items));
        setCursor(page.next_cursor);
        setStatus('ready');
      } catch (caught) {
        const classified = classifyAlumniJobsError(caught);
        if (classified.kind === 'absent') onAbsent?.();
        if (classified.kind === 'absent' || classified.kind === 'forbidden') {
          setStatus('denied');
          return;
        }
        setError(classified);
        setStatus('error');
      }
    },
    [postingId, organizationId, onAbsent],
  );

  if (status === 'denied') return null;

  const heading = (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      <FlagOutlinedIcon fontSize="small" aria-hidden />
      <Typography variant="body2">
        {reportCount === 0 ? 'Abuse reports: none.' : `Abuse reports: ${reportCount}.`}
      </Typography>
    </Box>
  );

  if (reportCount === 0) return heading;

  return (
    <Box component="section" aria-label={`Abuse reports for posting ${postingId}`}>
      {heading}
      {status === 'closed' ? (
        <Button variant="text" onClick={() => void load(null)} disabled={!online} sx={JOBS_TARGET_SX}>
          Show abuse reports
        </Button>
      ) : null}
      {status === 'loading' && items.length === 0 ? (
        <JobsStateView state={{ kind: 'loading', label: 'Loading abuse reports' }} />
      ) : null}
      {status === 'error' && error ? (
        <JobsStateView state={{ kind: 'error', error, onRetry: () => void load(items.length > 0 ? cursor : null) }} />
      ) : null}
      {status === 'ready' && items.length === 0 ? (
        <JobsStateView state={{ kind: 'empty', message: 'No abuse reports were returned.' }} />
      ) : null}
      {items.length > 0 ? (
        <List dense aria-label="Abuse reports">
          {items.map((report) => (
            <ListItem key={report.id} divider>
              <ListItemText
                primary={report.reason}
                secondary={`Reporter ${report.reporter_ref}, ${formatJobsDate(report.reported_at, timeZone)}`}
              />
            </ListItem>
          ))}
        </List>
      ) : null}
      {status === 'ready' && cursor ? (
        <Button variant="text" onClick={() => void load(cursor)} disabled={!online} sx={JOBS_TARGET_SX}>
          Show more reports
        </Button>
      ) : null}
    </Box>
  );
}
