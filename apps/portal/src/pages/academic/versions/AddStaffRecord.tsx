/**
 * Feature 31 B1231-AC3: the way to the hire act (feature 17 D17-HIRE) from the
 * assignment screen. An assignment needs a staff record, and the school
 * administrator records one for a member who already holds a staff role. The
 * role-grant operation only shows the button; the server decides who may hire.
 */
import { useState } from 'react';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';
import { HireExistingMemberDialog } from '@/components/staff/HireExistingMemberDialog';
import { useIsOperationAdmitted } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { SignedInOnly } from './SignedInOnly';

export function AddStaffRecord({ online }: { online: boolean }) {
  return (
    <SignedInOnly>
      <AdmittedHireEntry online={online} />
    </SignedInOnly>
  );
}

function AdmittedHireEntry({ online }: { online: boolean }) {
  return useIsOperationAdmitted('BP-GRANT-ISSUE-001') ? <HireEntry online={online} /> : null;
}

function HireEntry({ online }: { online: boolean }) {
  // The profile school, else the one school of the caller's grants (GET /auth/roles).
  const schoolId = useAuth().getCurrentOrganizationId?.() ?? null;
  const [open, setOpen] = useState(false);

  if (!schoolId) {
    return (
      <Typography variant="body2">
        A staff record is added in one school at a time, and your access does not name exactly one.
      </Typography>
    );
  }
  return (
    <>
      <Button variant="outlined" disabled={!online} onClick={() => setOpen(true)} sx={{ minHeight: 48, alignSelf: 'flex-start' }}>
        Add a staff record
      </Button>
      <HireExistingMemberDialog open={open} onOpenChange={setOpen} schoolId={schoolId} />
    </>
  );
}
