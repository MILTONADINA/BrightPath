import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Box, Divider, Typography } from '@mui/material';
import { InstitutionSetupWizard } from './InstitutionSetupWizard';
import { InstitutionPolicyEditor } from './InstitutionPolicyEditor';
import { InstitutionClassificationPanel } from './InstitutionClassificationPanel';
import { TENANT_OWNER_OPERATIONS } from '@brightpath/shared/capabilities';
import { useIsOperationAdmitted } from '@/components/navigation/capability-projection';
import { useActingSchool } from '@/pages/academic/enrolment/useActingSchool';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Feature 62 institution setup (portal, online-only). The policy editor opens
 * for the institution just created, else for the caller's own school (profile
 * or sole grant); `?organization=<leaf id>` and `?parent=<group id>` remain as
 * deep links. The create form is offered to whoever may create a school, and
 * when there is no school to show. The backend authorizes every call.
 */
export default function InstitutionSetupPage() {
  const [params] = useSearchParams();
  const requested = params.get('organization');
  const parent = params.get('parent');
  const [created, setCreated] = useState<string | null>(null);
  const mayCreate = useIsOperationAdmitted(TENANT_OWNER_OPERATIONS['school.create']);
  const { organizationId: ownSchool } = useActingSchool();
  const linked = requested && UUID.test(requested) ? requested : null;
  const organizationId = created ?? linked ?? ownSchool;

  return (
    <Box sx={{ p: { xs: 2, md: 4 } }}>
      <Typography variant="h4" component="h1" sx={{ mb: 3 }}>
        Institutions
      </Typography>
      {!created && !linked && (mayCreate || !ownSchool) && (
        <InstitutionSetupWizard
          parentOrganizationId={parent && UUID.test(parent) ? parent : undefined}
          onCreated={(result) => setCreated(result.organization_id)}
        />
      )}
      {organizationId && (
        <>
          <Divider sx={{ my: 3 }} />
          {/* Keyed by school: nothing of another school's stays on screen. */}
          <InstitutionClassificationPanel key={`class-${organizationId}`} organizationId={organizationId} />
          <InstitutionPolicyEditor key={`policy-${organizationId}`} organizationId={organizationId} />
        </>
      )}
    </Box>
  );
}
