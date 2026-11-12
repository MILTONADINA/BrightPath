/**
 * The minimum decision packet (FR-003): only allowlisted fields, never evidence
 * bytes. A score, if the server sends one, is labelled "evidence only". A
 * possible duplicate or shared contact is a warning only; nothing is merged.
 */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Typography from '@mui/material/Typography';
import type { AdmissionsReviewerPacket } from '@/lib/api/admissions-api';
import { ADMISSIONS_MESSAGES, formatInstant } from './admissions-messages';

export function PacketSummary({ packet }: { packet: AdmissionsReviewerPacket }) {
  const hasScore = packet.score !== undefined && packet.score !== null && packet.score !== '';
  return (
    <Box component="section" aria-labelledby="admissions-packet-heading" sx={{ mb: 3 }}>
      <Typography id="admissions-packet-heading" variant="h5" component="h2" gutterBottom>
        Decision packet
      </Typography>
      {packet.evidence_changed_since_review === true ? (
        <Alert severity="warning" role="alert" sx={{ mb: 2 }}>
          <strong>{ADMISSIONS_MESSAGES.evidenceChanged}.</strong> {ADMISSIONS_MESSAGES.evidenceChangedLong}
        </Alert>
      ) : null}
      {packet.duplicate_contact_warning === true ? (
        <Alert severity="warning" sx={{ mb: 2 }} data-testid="admissions-duplicate-warning">
          {ADMISSIONS_MESSAGES.duplicateWarning}
        </Alert>
      ) : null}
      <Typography>State: {packet.application_state}</Typography>
      <Typography>Current version: {packet.application_version}</Typography>
      {hasScore ? (
        <Typography data-testid="admissions-score">
          {ADMISSIONS_MESSAGES.scoreEvidenceOnly}: {String(packet.score)}
        </Typography>
      ) : null}
      <Typography>
        Last review:{' '}
        {packet.latest_review
          ? `${packet.latest_review.review_state} on ${formatInstant(packet.latest_review.created_at)}`
          : 'none yet'}
      </Typography>
      <Typography variant="h6" component="h3" sx={{ mt: 2 }}>Evidence requests</Typography>
      {packet.evidence_requests.length === 0 ? (
        <Typography>No evidence has been requested.</Typography>
      ) : (
        <List dense aria-label="Evidence requests">
          {packet.evidence_requests.map((request) => (
            <ListItem key={request.id} disableGutters>
              <ListItemText
                primary={`Purpose: ${request.purpose}`}
                secondary={`Request status: ${request.delivery_state} · ${formatInstant(request.created_at)}`}
              />
            </ListItem>
          ))}
        </List>
      )}
      <Typography variant="h6" component="h3" sx={{ mt: 2 }}>Corrections</Typography>
      {packet.corrections.length === 0 ? (
        <Typography>No corrections.</Typography>
      ) : (
        <List dense aria-label="Corrections">
          {packet.corrections.map((c) => (
            <ListItem key={c.correction_version} disableGutters>
              <ListItemText
                primary={`Correction ${c.correction_version}: ${c.correction_kind}`}
                secondary={`From version ${c.base_version} · ${formatInstant(c.created_at)}`}
              />
            </ListItem>
          ))}
        </List>
      )}
    </Box>
  );
}

/** Versions a review read, so the review stays tied to the inputs it saw. */
export function packetSourceVersions(packet: AdmissionsReviewerPacket): Record<string, number> {
  const versions: Record<string, number> = { application_version: packet.application_version };
  const latest = packet.corrections.reduce((max, c) => Math.max(max, c.correction_version), 0);
  if (latest > 0) versions.correction_version = latest;
  versions.evidence_request_count = packet.evidence_requests.length;
  return versions;
}
