/**
 * Feature 89 FR-021 (J086): one person drafts a course offering, another
 * publishes it and confirms the class sections it is taught in. The server
 * decides who may do which; a refused list says so.
 */
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';
import {
  confirmMapping,
  listOfferingDrafts,
  listPendingMappings,
  publishOfferingDraft,
} from '@/lib/api/tertiary-offering-drafts';
import { useContentIntent } from '../offering-section-mappings/useContentIntent';
import { DraftForm } from './DraftForm';
import { ReviewList } from './ReviewList';

function School({ organizationId }: { organizationId: string }) {
  const { intentFor } = useContentIntent();
  return (
    <>
      <Typography variant="h5" component="h2">Draft an offering</Typography>
      <DraftForm organizationId={organizationId} />
      <Typography variant="h5" component="h2">Drafts awaiting publication</Typography>
      <ReviewList
        queryKey={['offering-drafts', organizationId]}
        load={(cursor) => listOfferingDrafts(organizationId, cursor)}
        act={(draft) =>
          publishOfferingDraft({
            id: draft.id,
            organization_id: organizationId,
            expected_revision: draft.revision,
            intent_id: intentFor(['publish', organizationId, draft.id, draft.revision]),
          })
        }
        title={(draft) => draft.label}
        action="Publish"
        empty="No draft is waiting."
        blocked={(draft) => (draft.written_by_me ? 'You wrote this draft. Another person publishes it.' : null)}
      />
      <Typography variant="h5" component="h2">Class sections awaiting confirmation</Typography>
      <ReviewList
        queryKey={['offering-pending-mappings', organizationId]}
        load={(cursor) => listPendingMappings(organizationId, cursor)}
        act={(mapping) =>
          confirmMapping({
            id: mapping.id,
            organization_id: organizationId,
            intent_id: intentFor(['confirm', organizationId, mapping.id]),
          })
        }
        title={(mapping) => `${mapping.offering_label} in ${mapping.class_section_name}`}
        action="Confirm"
        empty="No class section is waiting."
      />
    </>
  );
}

export default function OfferingApprovalsPage() {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  return (
    <Box sx={{ p: { xs: 2, md: 3 }, display: 'grid', gap: 3, maxWidth: 900 }}>
      <Typography variant="h4" component="h1">Course offerings approval</Typography>
      {organizationId ? (
        <School key={organizationId} organizationId={organizationId} />
      ) : (
        <Typography role="alert">Choose a school first.</Typography>
      )}
    </Box>
  );
}
