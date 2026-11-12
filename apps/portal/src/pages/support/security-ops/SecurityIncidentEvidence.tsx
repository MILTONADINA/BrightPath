import { useEffect, useState } from 'react';
import { Alert, Box, Chip, Divider, Paper, Stack, Typography } from '@mui/material';
import {
  useForgetSecurityIncidentEvidence,
  useSecurityIncidentEvidence,
  type SecurityEvidenceVersion,
} from '@/hooks/useSecurityOperations';
import {
  SECURITY_OPS_UI_COPY,
  classifySecurityOpsFailure,
  formatSecurityOpsTime,
} from './security-ops-shared';
import { SecurityOpsDenied, SecurityOpsLoading, SecurityOpsRefusal } from './SecurityOpsStates';
import { SecurityIncidentEvidenceForms } from './SecurityIncidentEvidenceForms';

/**
 * US-33.3 / FR-005: evidence comes ONLY from the per-incident read, which the
 * server re-authorizes for the current actor on every call. The list never
 * carries evidence. When access has ended (SECURITY.INCIDENT.ACCESS_ENDED) any
 * evidence held in memory is dropped and nothing from the incident is shown.
 * A record that is not yours or not in your school reads as neutral denial.
 * No danger, risk or person label is shown or computed (FR-004).
 */
function list(values: string[] | null | undefined): string {
  return values && values.length > 0 ? values.join(', ') : '-';
}

function VersionBlock({ v, current }: { v: SecurityEvidenceVersion; current: boolean }) {
  return (
    <Paper variant="outlined" component="li" sx={{ p: 2, listStyle: 'none' }}>
      <Typography variant="subtitle2">
        Version {v.version}
        {current ? ' (latest)' : ''} - {formatSecurityOpsTime(v.created_at)}
      </Typography>
      <Typography sx={{ whiteSpace: 'pre-line', mt: 1, overflowWrap: 'anywhere' }}>{v.description}</Typography>
      <Typography variant="body2" sx={{ mt: 1 }}>
        Persons involved (as alleged): {list(v.persons_involved)}
      </Typography>
      <Typography variant="body2">Witnesses: {list(v.witnesses)}</Typography>
      {v.typed_references && v.typed_references.length > 0 && (
        <Typography variant="body2">
          References: {v.typed_references.map((r) => `${r.kind}: ${r.reference}`).join('; ')}
        </Typography>
      )}
      <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1 }}>
        Reason for this version: {v.reason}
      </Typography>
    </Paper>
  );
}

export function SecurityIncidentEvidence({ incidentId }: { incidentId: string }) {
  const evidence = useSecurityIncidentEvidence(incidentId);
  const forget = useForgetSecurityIncidentEvidence();
  const [endedByWrite, setEndedByWrite] = useState(false);
  const kind = endedByWrite
    ? 'access_ended'
    : evidence.error
      ? classifySecurityOpsFailure(evidence.error)
      : null;

  // Evidence is never shown from a previous read once the server refuses.
  useEffect(() => {
    if (kind === 'access_ended' || kind === 'denied') forget(incidentId);
  }, [kind, incidentId, forget]);

  if (evidence.isLoading && !endedByWrite) return <SecurityOpsLoading label="Loading incident record" />;
  if (kind === 'access_ended') {
    return (
      <Alert severity="info" data-testid="incident-access-ended" sx={{ my: 2 }}>
        {SECURITY_OPS_UI_COPY.accessEnded}
      </Alert>
    );
  }
  if (kind === 'denied') return <SecurityOpsDenied />;
  if (evidence.error || !evidence.data) {
    return (
      <SecurityOpsRefusal title="Could not load" error={evidence.error} onRetry={() => void evidence.refetch()} />
    );
  }
  const { incident, reader_role, versions } = evidence.data;
  const ordered = [...versions].sort((a, b) => b.version - a.version);
  return (
    <Box sx={{ mt: 2 }} data-testid="incident-evidence">
      <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 1, mb: 1 }}>
        <Chip label={`You are a current ${reader_role}`} variant="outlined" />
        <Chip label={`Retention class: ${incident.retention_class ?? 'not set'}`} variant="outlined" />
        {incident.legal_hold && <Chip label="Legal hold" variant="outlined" />}
      </Stack>
      <Typography variant="body2" color="text.secondary">
        This is a record of an allegation. BrightPath computes no risk or danger label and sends no
        external report; contacting police or an authority is a separate human decision.
      </Typography>
      <Divider sx={{ my: 2 }} />
      {ordered.length === 0 ? (
        <Typography color="text.secondary">No evidence version is recorded.</Typography>
      ) : (
        <Stack component="ul" spacing={1} sx={{ p: 0, m: 0 }} aria-label="Evidence versions">
          {ordered.map((v, i) => (
            <VersionBlock key={v.version} v={v} current={i === 0} />
          ))}
        </Stack>
      )}
      <SecurityIncidentEvidenceForms incidentId={incidentId} onAccessEnded={() => setEndedByWrite(true)} />
    </Box>
  );
}

export default SecurityIncidentEvidence;
