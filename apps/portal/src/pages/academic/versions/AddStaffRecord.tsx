/**
 * Feature 31 B1231-AC3: the way to the hire act (feature 17 D17-HIRE) from the
 * assignment screen. An assignment needs a staff record, and the school
 * administrator records one for a member who already holds a staff role. The
 * role-grant operation only shows the button; the server decides who may hire.
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';
import { HireExistingMemberDialog } from '@/components/staff/HireExistingMemberDialog';
import { useIsOperationAdmitted } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { soleGrantSchool } from '@/pages/admin/role-grants/grant-access';
import { fetchGrants } from '@/pages/admin/role-grants/grants-api';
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
  const { profile, getCurrentOrganizationId } = useAuth();
  const profileSchool = getCurrentOrganizationId?.() ?? null;
  const [open, setOpen] = useState(false);
  const ownGrants = useQuery({
    queryKey: ['grant-own-school', profile?.tenant_id, profile?.id],
    queryFn: () => fetchGrants({ page: 1, limit: 100, principalId: profile?.id ?? '', status: 'active' }),
    enabled: online && !profileSchool && !!profile?.id,
    staleTime: 0,
    retry: false,
  });
  const schoolId = profileSchool ?? (ownGrants.data ? soleGrantSchool(ownGrants.data.data) : null);

  if (ownGrants.isError) {
    return (
      <Alert
        severity="error"
        role="alert"
        action={(
          <Button color="inherit" aria-label="Retry: your school" onClick={() => void ownGrants.refetch()} sx={{ minHeight: 48 }}>
            Retry
          </Button>
        )}
      >
        Could not load. Try again.
      </Alert>
    );
  }
  if (!schoolId) {
    return ownGrants.data ? (
      <Typography variant="body2">
        A staff record is added in one school at a time, and your access does not name exactly one.
      </Typography>
    ) : null;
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
