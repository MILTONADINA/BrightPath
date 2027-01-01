/** Feature 49 FR-021: one journey record and the acts it allows. The server decides who may act. */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import {
  endJourneyEvidence,
  JOURNEY_EVIDENCE_KINDS,
  publishJourneyRecord,
  submitJourneyRecord,
  verifyJourneyRecord,
  type JourneyEvidenceKind,
  type JourneyRecord,
} from '@/lib/api/alumni-journey-records';
import { useContentIntent } from '../outcomes-receipts/useContentIntent';

const NEXT = {
  ENTERED: ['Verify', verifyJourneyRecord],
  VERIFIED: ['Submit', submitJourneyRecord],
  SUBMITTED: ['Publish', publishJourneyRecord],
} as const;

const statement = (label: string, value: string | null) => (
  <Typography variant="body2">
    {label}: {value ?? 'Missing'}
  </Typography>
);

export function JourneyRecordCard({ school, record }: { school: string; record: JourneyRecord }) {
  const refresh = ['alumni-journey-records', school];
  const advance = useContentIntent<{ school: string; record: JourneyRecord }>(
    `journey-record-${record.status}`,
    (v, intentId) => NEXT[v.record.status as keyof typeof NEXT][1](v.school, v.record, intentId),
    refresh
  );
  const end = useContentIntent<{
    school: string;
    id: string;
    evidence: JourneyEvidenceKind;
    reason: 'WITHDRAWN';
  }>(
    'journey-record-end',
    (v, intentId) => endJourneyEvidence(v.school, v.id, v.evidence, v.reason, intentId),
    refresh
  );
  const next = record.status === 'PUBLISHED' ? null : NEXT[record.status];
  const ended = new Set(record.ended.map((e) => e.evidence));
  return (
    <Paper variant="outlined" sx={{ p: 2 }} data-testid={`journey-record-${record.id}`}>
      <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mb: 1 }}>
        <Typography variant="subtitle1" component="h3">
          {record.journey}
        </Typography>
        <Chip size="small" variant="outlined" label={record.status} />
        <Typography variant="caption">valid until {record.valid_until.slice(0, 10)}</Typography>
      </Box>
      {statement('Consent', record.consent_statement)}
      {statement('Privacy', record.privacy_statement)}
      {statement('Recovery', record.recovery_statement)}
      {record.ended.map((e) => (
        <Alert key={e.evidence} severity="warning" sx={{ mt: 1 }}>
          {e.evidence} evidence {e.reason.toLowerCase()}
        </Alert>
      ))}
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mt: 2 }}>
        {next && record.ended.length === 0 && (
          <Button
            variant="contained"
            disabled={advance.isPending}
            sx={{ minHeight: 44 }}
            onClick={() => advance.mutate({ school, record })}
          >
            {next[0]}
          </Button>
        )}
        {JOURNEY_EVIDENCE_KINDS.filter((kind) => !ended.has(kind)).map((kind) => (
          <Button
            key={kind}
            variant="outlined"
            color="warning"
            disabled={end.isPending}
            sx={{ minHeight: 44 }}
            onClick={() =>
              end.mutate({ school, id: record.id, evidence: kind, reason: 'WITHDRAWN' })
            }
          >
            Withdraw {kind.toLowerCase()}
          </Button>
        ))}
      </Box>
      {(advance.isError || end.isError) && (
        <Alert severity="error" sx={{ mt: 1 }}>
          The act was refused.
        </Alert>
      )}
    </Paper>
  );
}
