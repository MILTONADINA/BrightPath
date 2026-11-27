/** Per-row findings list (client checks); announced politely to screen readers. */
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import { ROSTER_BATCH_STRINGS, type RosterBatchStringKey, type RosterBatchT } from './roster-batch.strings';
import type { RosterFinding } from './roster-batch-model';

const MAX_SHOWN = 50;

function isStringKey(value: unknown): value is RosterBatchStringKey {
  return typeof value === 'string' && value in ROSTER_BATCH_STRINGS;
}

export function findingText(finding: RosterFinding, t: RosterBatchT): string {
  const field = finding.vars.field;
  return t(finding.key, { ...finding.vars, ...(isStringKey(field) ? { field: t(field) } : {}) });
}

interface Props {
  findings: RosterFinding[];
  t: RosterBatchT;
  title?: string;
}

export function RosterBatchFindings({ findings, t, title }: Props) {
  if (findings.length === 0) return null;
  const blocking = findings.some((f) => f.blocking);
  const shown = findings.slice(0, MAX_SHOWN);
  return (
    <Alert severity={blocking ? 'error' : 'info'} role="status" aria-live="polite">
      {title && <AlertTitle>{title}</AlertTitle>}
      <Box component="ul" sx={{ m: 0, paddingInlineStart: 2.5 }}>
        {shown.map((f, i) => (
          <li key={`${f.row}-${f.key}-${i}`}>{findingText(f, t)}</li>
        ))}
        {findings.length > MAX_SHOWN && <li>{t('moreFindings', { count: findings.length - MAX_SHOWN })}</li>}
      </Box>
    </Alert>
  );
}
