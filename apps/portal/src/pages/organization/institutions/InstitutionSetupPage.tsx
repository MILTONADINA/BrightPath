import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Box, Divider, Typography } from '@mui/material';
import { InstitutionSetupWizard } from './InstitutionSetupWizard';
import { InstitutionPolicyEditor } from './InstitutionPolicyEditor';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Feature 62 institution setup (portal, online-only). `?organization=<leaf id>`
 * opens the policy editor for an existing institution; `?parent=<group id>`
 * creates the new institution under that group root. Access is decided by the
 * backend; a group-root role without a grant on the institution sees the
 * denied state the backend returns.
 */
export default function InstitutionSetupPage() {
  const [params] = useSearchParams();
  const requested = params.get('organization');
  const parent = params.get('parent');
  const [organizationId, setOrganizationId] = useState<string | null>(
    requested && UUID.test(requested) ? requested : null,
  );

  return (
    <Box sx={{ p: { xs: 2, md: 4 } }}>
      <Typography variant="h4" component="h1" sx={{ mb: 3 }}>
        Institutions
      </Typography>
      {!organizationId && (
        <InstitutionSetupWizard
          parentOrganizationId={parent && UUID.test(parent) ? parent : undefined}
          onCreated={(created) => setOrganizationId(created.organization_id)}
        />
      )}
      {organizationId && (
        <>
          <Divider sx={{ my: 3 }} />
          <InstitutionPolicyEditor organizationId={organizationId} />
        </>
      )}
    </Box>
  );
}
