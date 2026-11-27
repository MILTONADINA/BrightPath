/**
 * FR-018: the source-frozen preview of an issuance as the server recorded it: the state
 * trail requested -> source_frozen -> generating -> verified -> issued, the frozen source
 * content address, the artifact digest, the signing key version, supersession and the
 * retrieval expiry. The exact bytes are never rendered or rebuilt in the browser.
 */
import Box from '@mui/material/Box';
import Step from '@mui/material/Step';
import StepLabel from '@mui/material/StepLabel';
import Stepper from '@mui/material/Stepper';
import Typography from '@mui/material/Typography';
import type { TranscriptIssuance } from '@/lib/api/transcript-issuance';
import { ISSUANCE_STATES, ISSUANCE_STATE_TEXT, formatAsOf } from './transcript-labels';

function Row({ label, value }: { label: string; value: string }) {
  return (
    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
      <Typography variant="body2" sx={{ fontWeight: 600, minWidth: 180 }}>
        {label}
      </Typography>
      <Typography variant="body2" sx={{ wordBreak: 'break-all', fontFamily: 'monospace' }}>
        {value}
      </Typography>
    </Box>
  );
}

export function IssuanceSourcePreview({ issuance }: { issuance: TranscriptIssuance }) {
  const reached = new Set((issuance.transitions ?? []).map((t) => t.state));
  const active = ISSUANCE_STATES.reduce((last, state, index) => (reached.has(state) ? index : last), -1);
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, pt: 1 }} data-testid="issuance-source-preview">
      <Stepper activeStep={active + 1} alternativeLabel aria-label="Issuance progress">
        {ISSUANCE_STATES.map((state) => (
          <Step key={state} completed={reached.has(state)}>
            <StepLabel>{ISSUANCE_STATE_TEXT[state]}</StepLabel>
          </Step>
        ))}
      </Stepper>
      <Row label="Issuance number" value={String(issuance.issuance_no)} />
      <Row label="Issuer" value={issuance.issuer_id} />
      <Row label="Issued at" value={formatAsOf(issuance.issued_at)} />
      <Row label="Frozen source" value={issuance.source_content_address} />
      <Row label="Artifact digest" value={issuance.artifact_digest} />
      <Row label="Signature" value={`${issuance.algorithm}, key v${issuance.key_version}`} />
      <Row label="Supersedes" value={issuance.supersedes ?? 'None (first issuance)'} />
      <Row label="Retrievable until" value={formatAsOf(issuance.retrieval_expires_at)} />
    </Box>
  );
}
