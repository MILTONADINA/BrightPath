/**
 * US-32.2 / US-32.4 reviewer packet. Shows only the permitted fields the
 * backend projects, the criterion revision and the checks that may inform a
 * decision; disputed or unverified sources are counted, never shown as usable.
 * No score, rank or recommendation is shown or computed here.
 */
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { getReviewerPacket, type ReviewerPacket } from '@/lib/api/recruitment';
import { RecruitmentStatusGate } from './RecruitmentStatus';

const FIELD_LABELS: Record<string, string> = {
  full_name: 'Name',
  contact_email: 'Email',
  contact_phone: 'Phone',
  employment_history: 'Employment history',
  qualifications: 'Qualifications',
  availability: 'Availability',
  cv_file_ref: 'CV file reference',
};

function display(value: unknown): string {
  if (value === null || value === undefined || value === '') return 'Not provided';
  return typeof value === 'string' ? value : JSON.stringify(value);
}

export function PacketBody({ packet }: { packet: ReviewerPacket }) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        Application version {packet.version} · made against requisition revision {packet.requisition_revision} ·
        current criteria revision {packet.criteria_revision ?? 'unknown'}
      </Typography>
      {packet.criteria_revision !== null && packet.criteria_revision !== packet.requisition_revision && (
        <Alert severity="warning">The requisition changed after this application was made.</Alert>
      )}
      {packet.duplicate_review_flag && (
        <Alert severity="info">This may duplicate another application. A person decides; records are never merged.</Alert>
      )}
      <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '12rem 1fr' }, gap: 1 }}>
        {Object.entries(packet.fields).map(([key, value]) => (
          <Box key={key} sx={{ display: 'contents' }}>
            <Box component="dt" sx={{ fontWeight: 600 }}>{FIELD_LABELS[key] ?? key}</Box>
            <Box component="dd" sx={{ m: 0, whiteSpace: 'pre-wrap' }}>{display(value)}</Box>
          </Box>
        ))}
      </Box>
      <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 600 }}>Checks that may inform a decision</Typography>
      {packet.checks.length === 0 ? (
        <Typography variant="body2">None.</Typography>
      ) : (
        <Box component="ul" sx={{ m: 0, pl: 3 }}>
          {packet.checks.map((check) => <li key={check.id}>{check.kind}</li>)}
        </Box>
      )}
      {packet.excluded_check_count > 0 && (
        <Alert severity="info">
          {packet.excluded_check_count} check(s) are excluded because they are disputed, unverified or lack a basis.
        </Alert>
      )}
    </Box>
  );
}

export function ReviewerPacketView({ applicationId }: { applicationId: string }) {
  const packet = useQuery({
    queryKey: ['recruitment', 'packet', applicationId],
    queryFn: () => getReviewerPacket(applicationId),
  });
  return (
    <Paper sx={{ p: 2 }} aria-label="Reviewer packet">
      <Typography component="h2" variant="h6" sx={{ mb: 1 }}>Reviewer packet</Typography>
      <RecruitmentStatusGate loading={packet.isLoading} error={packet.error} onRetry={() => { void packet.refetch(); }}>
        {packet.data && <PacketBody packet={packet.data} />}
      </RecruitmentStatusGate>
    </Paper>
  );
}
