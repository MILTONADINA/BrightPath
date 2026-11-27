import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { AuditAccessGrant } from '@/lib/api/auditEvidence';
import { AUDIT_EVIDENCE_COPY } from './audit-evidence-copy';
import { formatAuditDate } from './audit-export-form';

const G = AUDIT_EVIDENCE_COPY.grants;

function purposeLabel(purpose: string): string {
  return (G.purposes as Record<string, string>)[purpose] ?? purpose;
}

/** Grant metadata only: purpose, status and expiry. Never a payload preview. */
export function AuditGrantCard({ grant }: { grant: AuditAccessGrant }) {
  const rows: Array<[string, string]> = [
    [G.fields.id, grant.id],
    [G.fields.tenant, grant.tenant_id],
    [G.fields.purpose, purposeLabel(grant.purpose)],
    [G.fields.status, G.statuses[grant.status] ?? grant.status],
    [G.fields.expires, formatAuditDate(grant.expires_at)],
  ];
  return (
    <Paper variant="outlined" sx={{ p: 2 }} role="status" aria-live="polite">
      <Stack component="dl" spacing={0.5} sx={{ m: 0 }}>
        {rows.map(([label, value]) => (
          <Stack key={label} direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
            <Typography component="dt" sx={{ fontWeight: 600 }}>
              {label}:
            </Typography>
            <Typography component="dd" sx={{ m: 0, wordBreak: 'break-all' }}>
              {value}
            </Typography>
          </Stack>
        ))}
      </Stack>
    </Paper>
  );
}
