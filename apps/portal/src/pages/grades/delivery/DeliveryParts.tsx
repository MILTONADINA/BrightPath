import { Alert, Button, Stack, TextField } from '@mui/material';
import {
  classifySecurityOpsFailure,
  isSecurityOpsReleaseUnavailable,
  securityOpsCode,
} from '@/pages/support/security-ops/security-ops-shared';

const REFUSALS: Record<string, string> = {
  'REPORT_CARD.DELIVERY.APPROVER_REQUIRED': 'Only a person your school named can do this. Nothing was saved.',
  'REPORT_CARD.DELIVERY.SELF_APPROVAL': 'You cannot approve work you prepared or issued. Nothing was saved.',
};

export const RELEASE_UNAVAILABLE = "This is not available in your school's release.";

export function ReadFailure({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  if (!error) return null;
  if (isSecurityOpsReleaseUnavailable(error)) return <Alert severity="info">{RELEASE_UNAVAILABLE}</Alert>;
  return (
    <Alert
      severity="error"
      role="alert"
      action={
        <Button color="inherit" onClick={onRetry} sx={{ minHeight: 48 }}>
          Try again
        </Button>
      }
    >
      Could not load. Try again.
    </Alert>
  );
}

export function WriteFailure({ error }: { error: unknown }) {
  if (!error) return null;
  const code = securityOpsCode(error);
  const text = isSecurityOpsReleaseUnavailable(error)
    ? RELEASE_UNAVAILABLE
    : ((code && REFUSALS[code]) ??
      (classifySecurityOpsFailure(error) === 'denied'
        ? 'You do not have access. Nothing was saved.'
        : 'This was not saved. Your entries are kept. Check them and try again.'));
  return (
    <Alert severity="error" role="alert">
      {text}
    </Alert>
  );
}

export function LoadMore({ show, onMore }: { show: boolean; onMore: () => void }) {
  if (!show) return null;
  return (
    <Button variant="outlined" onClick={onMore} sx={{ minHeight: 48, alignSelf: 'center' }}>
      Load more
    </Button>
  );
}

export interface Why {
  reason: string;
  evidence: string;
  provenance: string;
}
export const EMPTY_WHY: Why = { reason: '', evidence: '', provenance: '' };
export const whyComplete = (why: Why) =>
  !!why.reason.trim() && !!why.evidence.trim() && !!why.provenance.trim();

/** The reason, evidence and provenance every delivery decision states. */
export function WhyFields({
  value,
  onChange,
  labels,
}: {
  value: Why;
  onChange: (next: Why) => void;
  labels: [string, string, string];
}) {
  return (
    <Stack spacing={2}>
      {(['reason', 'evidence', 'provenance'] as const).map((key, i) => (
        <TextField
          key={key}
          label={labels[i]}
          value={value[key]}
          onChange={(e) => onChange({ ...value, [key]: e.target.value })}
          slotProps={{ htmlInput: { maxLength: 2000 } }}
        />
      ))}
    </Stack>
  );
}
