import { useRef, useState, type ChangeEvent } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  parseAuditManifestText,
  verifyAuditManifest,
  type AuditVerification,
  type AuditVerifyRequest,
} from '@/lib/api/auditEvidence';
import { AUDIT_EVIDENCE_COPY } from './audit-evidence-copy';
import { AuditErrorView, AuditVerificationLine } from './AuditStateViews';
import { useAuditRequest } from './useAuditRequest';

const V = AUDIT_EVIDENCE_COPY.verify;
/** Only the manifest line of an artifact is read; never the whole file. */
const MANIFEST_READ_BYTES = 256 * 1024;

function positiveInt(value: string): number | undefined {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 ? n : undefined;
}

/**
 * FR-006 verification of a downloaded manifest or a live range. The result is
 * announced in an aria-live region as text ("Verified" or the first break and
 * its class), never by colour alone. A failure is reported, never repaired.
 */
export function AuditVerifyTab({ online, operator }: { online: boolean; operator: boolean }) {
  const [text, setText] = useState('');
  const [tenantId, setTenantId] = useState('');
  const [from, setFrom] = useState('');
  const [through, setThrough] = useState('');
  const [invalid, setInvalid] = useState(false);
  const result = useAuditRequest<AuditVerification>();
  const fileInput = useRef<HTMLInputElement>(null);
  const { reset } = result;

  const tenant = operator && tenantId.trim() ? { tenant_id: tenantId.trim() } : {};

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    reset();
    const head = await file.slice(0, MANIFEST_READ_BYTES).text();
    const manifest = parseAuditManifestText(head);
    setInvalid(!manifest);
    setText(manifest ? JSON.stringify(manifest, null, 2) : '');
  };

  const submit = (request: AuditVerifyRequest) => {
    void result.run(() => verifyAuditManifest(request));
  };

  const verifyManifest = () => {
    const manifest = parseAuditManifestText(text);
    setInvalid(!manifest);
    if (manifest) submit({ manifest, ...tenant });
  };

  const fromSeq = positiveInt(from);
  const throughSeq = positiveInt(through);
  const rangeValid =
    (from === '' || fromSeq !== undefined) &&
    (through === '' || throughSeq !== undefined) &&
    (fromSeq === undefined || throughSeq === undefined || throughSeq >= fromSeq);

  return (
    <Stack spacing={3}>
      <Paper variant="outlined" sx={{ p: 3 }}>
        <Stack spacing={2}>
          <Typography component="h3" variant="h6">
            {V.title}
          </Typography>
          <Typography>{V.intro}</Typography>
          {operator ? (
            <TextField
              label={AUDIT_EVIDENCE_COPY.exports.tenant}
              value={tenantId}
              onChange={(e) => setTenantId(e.target.value)}
            />
          ) : null}
          <Box>
            <Button variant="outlined" onClick={() => fileInput.current?.click()}>
              {V.file}
            </Button>
            <input
              ref={fileInput}
              hidden
              type="file"
              accept=".json,.ndjson,application/json"
              aria-label={V.file}
              onChange={(e) => void onFile(e)}
            />
          </Box>
          <TextField
            multiline
            minRows={4}
            maxRows={12}
            label={V.paste}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setInvalid(false);
              reset();
            }}
            error={invalid}
            helperText={invalid ? V.invalid : undefined}
            slotProps={{ htmlInput: { spellCheck: false } }}
            sx={{ '& textarea': { fontFamily: 'monospace' } }}
          />
          <Box>
            <Button
              variant="contained"
              disabled={!online || !text.trim() || result.pending}
              onClick={verifyManifest}
            >
              {result.pending ? V.running : V.run}
            </Button>
          </Box>
        </Stack>
      </Paper>

      <Paper variant="outlined" sx={{ p: 3 }}>
        <Stack spacing={2}>
          <Typography component="h3" variant="h6">
            {V.liveTitle}
          </Typography>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
            <TextField type="number" label={V.fromSequence} value={from} onChange={(e) => { setFrom(e.target.value); reset(); }} slotProps={{ htmlInput: { min: 1 } }} />
            <TextField type="number" label={V.throughSequence} value={through} onChange={(e) => { setThrough(e.target.value); reset(); }} slotProps={{ htmlInput: { min: 1 } }} />
          </Box>
          <Box>
            <Button
              variant="contained"
              disabled={!online || !rangeValid || result.pending}
              onClick={() =>
                submit({
                  ...(fromSeq !== undefined ? { from_sequence: fromSeq } : {}),
                  ...(throughSeq !== undefined ? { through_sequence: throughSeq } : {}),
                  ...tenant,
                })
              }
            >
              {V.runLive}
            </Button>
          </Box>
        </Stack>
      </Paper>

      <Box role="status" aria-live="polite" aria-label={V.resultLabel}>
        {result.data ? (
          <AuditVerificationLine result={result.data} />
        ) : null}
      </Box>
      {result.error ? <AuditErrorView error={result.error} /> : null}
    </Stack>
  );
}
