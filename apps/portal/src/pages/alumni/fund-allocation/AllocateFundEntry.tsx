/**
 * Feature 48 FR-005 / FR-006 / US-48.3: the "Allocate to restricted fund"
 * action on the staff /alumni/donations page.
 *
 * Denied means absent: without 'finance.fund.allocate' no action renders, and
 * no auth, read or dialog hook runs. The donation rows on that page are
 * recorded gifts, not settlements: the settlement is picked from the server's
 * list of settled donations with an unallocated amount.
 */
import { useCallback, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';
import { useAuth } from '@/contexts/AuthContext';
import FundAllocationDialog from '../FundAllocationDialog';
import { AllocateFundWithPicker } from './AllocateFundWithPicker';
import { TOUCH_TARGET_SX } from './AlumniOutcomeAlert.helpers';
import { useAlumniOnboardingCapabilities } from '../capabilities';

function AllocateFundAction() {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId?.() ?? null;
  const [open, setOpen] = useState(false);
  // Each opening starts with nothing picked and reads again.
  const [opened, setOpened] = useState(0);
  // SL-8: an unknown outcome is kept, never re-mounted away.
  const pending = useRef(false);
  const onPendingChange = useCallback((value: boolean) => {
    pending.current = value;
  }, []);
  return (
    <Box>
      <Button
        variant="outlined"
        startIcon={<AccountBalanceIcon />}
        onClick={() => {
          if (!pending.current) setOpened((count) => count + 1);
          setOpen(true);
        }}
        sx={TOUCH_TARGET_SX}
      >
        Allocate to restricted fund
      </Button>
      {organizationId ? (
        <AllocateFundWithPicker
          key={`${organizationId}:${opened}`}
          open={open}
          onClose={() => setOpen(false)}
          organizationId={organizationId}
          onPendingChange={onPendingChange}
        />
      ) : (
        <FundAllocationDialog open={open} onClose={() => setOpen(false)} organizationId={null} />
      )}
    </Box>
  );
}

export default function AllocateFundEntry() {
  const capabilities = useAlumniOnboardingCapabilities();
  if (!capabilities.has('finance.fund.allocate')) return null;
  return <AllocateFundAction />;
}
