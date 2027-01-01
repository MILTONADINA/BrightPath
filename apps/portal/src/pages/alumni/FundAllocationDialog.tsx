/**
 * Feature 48 US-48.3 / FR-005 / FR-006: Fund allocation dialog.
 *
 * Staff-only (finance approver). Shows the settled amount and currency, a
 * restricted fund and purpose picker, an exact-money input, and a correction
 * action with a required reason. Connected-only: nothing is stored locally.
 *
 * The settlement is picked from the server read passed in as `picker`
 * (AllocateFundWithPicker); with nothing to pass the dialog says so.
 *
 * MUI Dialog returns focus to the element that opened it on close.
 */

import { useId, useState, type ReactNode } from 'react';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import Button from '@mui/material/Button';
import Alert from '@mui/material/Alert';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import CloudOffIcon from '@mui/icons-material/CloudOff';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import type { RestrictedFundAllocation } from '@/lib/api/fund-allocations';
import { AllocateFundPanel } from './fund-allocation/AllocateFundPanel';
import { CorrectAllocationPanel } from './fund-allocation/CorrectAllocationPanel';
import { TOUCH_TARGET_SX } from './fund-allocation/AlumniOutcomeAlert.helpers';
import type {
  FundAllocationFundOption,
  FundAllocationSettlement,
  FundAllocationTarget,
} from './fund-allocation/types';

export interface FundAllocationDialogProps {
  open: boolean;
  onClose: () => void;
  /** Leaf school (ADR-006) of the settlement; null when unknown. */
  organizationId: string | null;
  settlement?: FundAllocationSettlement | null;
  funds?: FundAllocationFundOption[] | null;
  /** Open straight into correction of an existing allocation. */
  correctAllocation?: FundAllocationTarget | null;
  /** Lets the person pick the settlement; it owns the loading and failed states. */
  picker?: ReactNode;
  /** SL-8: a request is being sent or its outcome is unknown. */
  pending?: boolean;
  onPendingChange?: (pending: boolean) => void;
  onAllocated?: (allocation: RestrictedFundAllocation) => void;
  onCorrected?: (correction: RestrictedFundAllocation) => void;
}

function toTarget(allocation: RestrictedFundAllocation): FundAllocationTarget {
  return {
    id: allocation.id,
    fundId: allocation.fund_id,
    amountMinor: allocation.amount_minor,
    currency: allocation.currency,
  };
}

export default function FundAllocationDialog({
  open,
  onClose,
  organizationId,
  settlement = null,
  funds = null,
  correctAllocation = null,
  picker,
  pending = false,
  onPendingChange,
  onAllocated,
  onCorrected,
}: FundAllocationDialogProps) {
  const titleId = useId();
  const online = useOnlineStatus();
  const [correcting, setCorrecting] = useState<FundAllocationTarget | null>(correctAllocation);
  const target = correcting ?? correctAllocation;

  // The panel holding an unknown outcome is never replaced by a re-read.
  const unavailable = !organizationId
    ? 'Your school could not be determined, so no allocation can be made.'
    : !target && !settlement && !picker
      ? 'No settled contribution is selected.'
      : !pending && !target && (picker ? funds?.length === 0 : !funds || funds.length === 0)
        ? 'No approved restricted fund is available to choose from.'
        : null;

  return (
    <Dialog open={open} keepMounted={pending} onClose={onClose} aria-labelledby={titleId} fullWidth maxWidth="sm">
      <DialogTitle id={titleId}>{target ? 'Correct fund allocation' : 'Allocate to a restricted fund'}</DialogTitle>
      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
        {!online ? (
          <Alert severity="warning" icon={<CloudOffIcon />} role="status">
            You are offline. Allocation needs a connection; nothing is saved on this device.
          </Alert>
        ) : null}
        {target ? null : picker}
        {unavailable ? (
          <Alert severity="info" icon={<InfoOutlinedIcon />} role="status">
            {unavailable}
          </Alert>
        ) : target && organizationId ? (
          <CorrectAllocationPanel
            organizationId={organizationId}
            allocation={target}
            onCorrected={onCorrected}
            onPendingChange={onPendingChange}
          />
        ) : settlement && funds && organizationId ? (
          <AllocateFundPanel
            key={settlement.id}
            organizationId={organizationId}
            settlement={settlement}
            funds={funds}
            onAllocated={onAllocated}
            onPendingChange={onPendingChange}
            onCorrect={(allocation) => setCorrecting(toTarget(allocation))}
          />
        ) : null}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} sx={TOUCH_TARGET_SX}>
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
}
