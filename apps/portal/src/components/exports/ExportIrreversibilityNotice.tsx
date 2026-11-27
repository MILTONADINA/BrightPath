import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';

/**
 * BPB-API-COHORT-EXPORT FR-012 / FR-013: the one irreversibility statement shown before
 * the first download and after a revocation. It must never claim that delivered bytes
 * were recalled. Text matches the backend notice key `export.retrieval.irreversible_notice`.
 * Exports are disabled in V1; this notice ships with any profile that enables them.
 */
export const EXPORT_IRREVERSIBILITY_TEXT =
  'Once downloaded, this file cannot be recalled. Revoking access stops future downloads only; copies already delivered, printed or shared are outside BrightPath control.';

export const EXPORT_REVOKED_TEXT =
  'Access to this export was revoked. Future downloads are blocked. Any copy downloaded, printed or shared before the revocation cannot be recalled.';

interface ExportIrreversibilityNoticeProps {
  revoked?: boolean;
}

export function ExportIrreversibilityNotice({
  revoked = false,
}: ExportIrreversibilityNoticeProps) {
  return (
    <Alert severity="warning" role="status" aria-live="polite" sx={{ my: 2 }}>
      <AlertTitle>{revoked ? 'Access removed' : 'Before you download'}</AlertTitle>
      {revoked ? EXPORT_REVOKED_TEXT : EXPORT_IRREVERSIBILITY_TEXT}
    </Alert>
  );
}
