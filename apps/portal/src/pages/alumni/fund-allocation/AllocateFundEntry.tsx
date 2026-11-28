/**
 * Feature 48 FR-005 / FR-006 / US-48.3: the "Allocate to restricted fund"
 * action on the staff /alumni/donations page.
 *
 * Denied means absent: without 'finance.fund.allocate' no action renders, and
 * no auth or dialog hook runs. The donation rows on that page are recorded
 * gifts, NOT settlements and NOT invoices, so nothing from them is passed in.
 * The backend exposes no settlement, restricted-fund or headroom read
 * (TODO in FundAllocationDialog.tsx), so the dialog opens in its truthful
 * no-settlement state; it never invents an amount or currency.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';
import { useAuth } from '@/contexts/AuthContext';
import FundAllocationDialog from '../FundAllocationDialog';
import { TOUCH_TARGET_SX } from './AlumniOutcomeAlert.helpers';
import { useAlumniOnboardingCapabilities } from '../capabilities';

function AllocateFundAction() {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId?.() ?? null;
  const [open, setOpen] = useState(false);
  return (
    <Box>
      <Button
        variant="outlined"
        startIcon={<AccountBalanceIcon />}
        onClick={() => setOpen(true)}
        sx={TOUCH_TARGET_SX}
      >
        Allocate to restricted fund
      </Button>
      <FundAllocationDialog
        open={open}
        onClose={() => setOpen(false)}
        organizationId={organizationId}
        settlement={null}
        funds={null}
      />
    </Box>
  );
}

export default function AllocateFundEntry() {
  const capabilities = useAlumniOnboardingCapabilities();
  if (!capabilities.has('finance.fund.allocate')) return null;
  return <AllocateFundAction />;
}
