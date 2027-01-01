/** b0101: admission policies, drafted by one person and published by another. */
import Typography from '@mui/material/Typography';
import { DraftList } from './DraftList';
import { PolicyDraftForm } from './PolicyDraftForm';
import { SchoolPage } from './SchoolPage';

export default function PoliciesPage() {
  return (
    <SchoolPage title="Admission policies">
      {(organizationId) => (
        <>
          <Typography variant="h5" component="h2">
            Draft a version
          </Typography>
          <PolicyDraftForm organizationId={organizationId} />
          <Typography variant="h5" component="h2">
            Drafts
          </Typography>
          <DraftList kind="policy" organizationId={organizationId} />
        </>
      )}
    </SchoolPage>
  );
}
