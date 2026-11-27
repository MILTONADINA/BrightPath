import { useState } from 'react';
import { Box, Button, Paper, Stack, Typography } from '@mui/material';
import {
  SECURITY_INCIDENT_PAGE_LIMIT,
  useSecurityIncidentSummaries,
  type SecurityIncidentSummary,
} from '@/hooks/useSecurityOperations';
import { SECURITY_OPS_UI_COPY, formatSecurityOpsTime } from './security-ops-shared';
import {
  SecurityOpsEmpty,
  SecurityOpsLoading,
  SecurityOpsPage,
  SecurityOpsRefusal,
} from './SecurityOpsStates';
import { SecurityIncidentEvidence } from './SecurityIncidentEvidence';

/**
 * US-33.3 Incident review (restricted).
 *
 * The list shows allegation summaries only; evidence is opened per incident
 * and the server re-authorizes the reader as a current incident actor on that
 * read. Severity is the reporter's stated value, shown as plain text with no
 * danger colouring, score or label (FR-004). No external report is sent.
 */
function SummaryRow({
  incident,
  open,
  onToggle,
}: {
  incident: SecurityIncidentSummary;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <Paper component="li" variant="outlined" sx={{ p: 2, listStyle: 'none' }}>
      <Stack direction="row" spacing={2} sx={{ flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
        <Box sx={{ flex: '1 1 260px', minWidth: 0 }}>
          <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{incident.title}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
            {incident.incident_type} - {incident.location}
          </Typography>
          <Typography variant="caption" color="text.secondary" component="p">
            Reported severity: {incident.severity} - occurred {formatSecurityOpsTime(incident.occurred_at)}
            {incident.status ? ` - status: ${incident.status}` : ''}
          </Typography>
        </Box>
        <Button variant="outlined" onClick={onToggle} aria-expanded={open} sx={{ minHeight: 48 }}>
          {open ? 'Close record' : 'Open record'}
        </Button>
      </Stack>
      {open && <SecurityIncidentEvidence key={incident.id} incidentId={incident.id} />}
    </Paper>
  );
}

export default function SecurityIncidentReview() {
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);
  const summaries = useSecurityIncidentSummaries(page);
  const rows = Array.isArray(summaries.data) ? summaries.data : [];
  const hasNext = rows.length >= SECURITY_INCIDENT_PAGE_LIMIT;

  const goTo = (next: number) => {
    setOpenId(null);
    setPage(next);
  };

  return (
    <SecurityOpsPage
      title="Incident review"
      description="Restricted allegation records. Evidence is readable only by the incident's current actors."
      errors={[summaries.error]}
    >
      {summaries.isLoading ? (
        <SecurityOpsLoading label="Loading incidents" />
      ) : summaries.error ? (
        <SecurityOpsRefusal title="Could not load" error={summaries.error} onRetry={() => void summaries.refetch()} />
      ) : rows.length === 0 ? (
        <SecurityOpsEmpty text={SECURITY_OPS_UI_COPY.noIncidents} />
      ) : (
        <Stack component="ul" spacing={1} sx={{ p: 0, m: 0 }}>
          {rows.map((incident) => (
            <SummaryRow
              key={incident.id}
              incident={incident}
              open={openId === incident.id}
              onToggle={() => setOpenId((cur) => (cur === incident.id ? null : incident.id))}
            />
          ))}
        </Stack>
      )}
      <Stack direction="row" spacing={1} sx={{ justifyContent: 'center', my: 2 }}>
        <Button disabled={page <= 1} onClick={() => goTo(page - 1)} sx={{ minHeight: 48 }}>
          Previous page
        </Button>
        <Button disabled={!hasNext} onClick={() => goTo(page + 1)} sx={{ minHeight: 48 }}>
          Next page
        </Button>
      </Stack>
    </SecurityOpsPage>
  );
}
