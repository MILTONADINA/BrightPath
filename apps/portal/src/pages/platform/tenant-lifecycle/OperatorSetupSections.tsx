/**
 * P1-57: the operator's way to the two pages that come before activation. They
 * open inside Tenant Provisioning, which the operator's menu already lists:
 * commercial offers (draft, second-operator approval) and platform access (how
 * that second operator gets a grant). Nothing is mounted until it is opened.
 * Presentation only; the server asks for the stored grant on every call.
 */
import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import { NAV_OPERATION_BINDINGS } from '@/components/navigation/capability-projection/navOperationBindings';
import { useIsOperationAdmitted } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { ISSUE_OPERATION } from '@/pages/admin/role-grants/grant-access';
import PlatformGrantsPage from '@/pages/platform/platform-grants/PlatformGrantsPage';
import CommercialOffersPage from '@/pages/tenancy-lifecycle/platform/CommercialOffersPage';

export function OperatorSetupSections({ draftFor }: { draftFor?: { tenantId: string } }) {
  const mayActivate = useIsOperationAdmitted(NAV_OPERATION_BINDINGS['/platform-admin/tenants/:id/lifecycle']);
  const mayGrant = useIsOperationAdmitted(ISSUE_OPERATION);
  const [offers, setOffers] = useState(false);
  const [access, setAccess] = useState(false);
  useEffect(() => {
    if (draftFor) setOffers(true);
  }, [draftFor]);

  return (
    <>
      {mayActivate && (
        <Box>
          <Button variant="outlined" aria-expanded={offers} onClick={() => setOffers(!offers)} sx={{ minHeight: 48 }}>
            Commercial offers
          </Button>
        </Box>
      )}
      {mayActivate && offers && <CommercialOffersPage embedded draftFor={draftFor} />}
      {mayGrant && (
        <Box>
          <Button variant="outlined" aria-expanded={access} onClick={() => setAccess(!access)} sx={{ minHeight: 48 }}>
            Platform access
          </Button>
        </Box>
      )}
      {mayGrant && access && <PlatformGrantsPage embedded />}
    </>
  );
}
