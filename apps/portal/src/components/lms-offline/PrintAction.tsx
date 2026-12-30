/**
 * Print a text version of a material (feature 69, US-69.4, FR-008).
 *
 * Rendered only when the backend reports the `lms.material.print` operation
 * enabled for the caller's school; while that read is loading, refused,
 * disabled or failed, nothing is rendered (no entry for a disabled
 * operation). The request never asks for private data, carries one intent id
 * as both `intent_id` and `Idempotency-Key` (reused if the same action is
 * retried), and the receipt is handed to the caller without rendering any
 * material content here. The server still enforces the policy and the grant.
 */
import { useRef } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import PrintIcon from '@mui/icons-material/Print';
import { useAuth } from '@/contexts/AuthContext';
import {
  isPrintAuthorized,
  useLmsOfflineClaims,
  useLmsPrintMaterial,
  type LmsOfflinePrintReceipt,
} from '@/hooks/useLmsOfflineContent';
import { LMS_OFFLINE_COPY } from './lms-offline-copy';
import { toLmsOfflineError } from './lms-offline-errors';
import { LmsOfflineErrorState } from './LmsOfflineStates';
import { lmsTouchTarget } from './LmsOfflineStates.helpers';

export interface PrintActionProps {
  materialId: string;
  /** Receives the accessible-text receipt to open the printable view. */
  onPrintable?: (receipt: LmsOfflinePrintReceipt) => void;
  /** Test seam for the per-action intent id. */
  newIntentId?: () => string;
}

function defaultIntentId(): string {
  return crypto.randomUUID();
}

export function PrintAction({ materialId, onPrintable, newIntentId = defaultIntentId }: PrintActionProps) {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  const claims = useLmsOfflineClaims(organizationId);
  const print = useLmsPrintMaterial();
  const intentRef = useRef<string | null>(null);

  if (!organizationId || !claims.isSuccess || !isPrintAuthorized(claims.data)) {
    return null;
  }

  const onPrint = () => {
    // One intent per learner action; a retry after a failure reuses it.
    intentRef.current = intentRef.current ?? newIntentId();
    print.mutate(
      { materialId, organizationId, intentId: intentRef.current },
      {
        onSuccess: (receipt) => {
          intentRef.current = null;
          onPrintable?.(receipt);
        },
        onError: (error) => {
          // A refusal is final for this intent; only a transport failure retries it.
          if (toLmsOfflineError(error).kind !== 'network') intentRef.current = null;
        },
      },
    );
  };

  const error = print.isError ? toLmsOfflineError(print.error) : null;
  const statusId = `lms-print-${materialId}-status`;

  return (
    <Box
      data-testid="print-action"
      sx={{ display: 'flex', flexDirection: 'column', gap: 1, alignItems: 'flex-start' }}
    >
      <Button
        variant="outlined"
        startIcon={<PrintIcon aria-hidden="true" />}
        onClick={onPrint}
        disabled={print.isPending}
        aria-describedby={statusId}
        sx={lmsTouchTarget}
      >
        {print.isPending ? LMS_OFFLINE_COPY.printing : LMS_OFFLINE_COPY.print}
      </Button>
      <Box id={statusId} role="status" aria-live="polite">
        {print.isSuccess && (
          <Typography variant="body2" data-testid="print-ready">
            {LMS_OFFLINE_COPY.printReady}
          </Typography>
        )}
      </Box>
      {error && error.kind === 'print_refused' && (
        <Typography variant="body2" color="text.secondary" data-testid="print-refused">
          {LMS_OFFLINE_COPY.printRefused}
        </Typography>
      )}
      {error && error.kind !== 'print_refused' && (
        <LmsOfflineErrorState error={error} neutralText={LMS_OFFLINE_COPY.printRefused} />
      )}
    </Box>
  );
}

export default PrintAction;
