/** b0101: staff record an application for a learner of the school. */
import { useState, type FormEvent } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { EvidenceFileField, type ChosenFile } from './EvidenceFileField';
import { PagedSelect } from './PagedSelect';
import { SchoolPage } from './SchoolPage';
import { useSetupWrite } from './useSetupWrite';

function ApplicationForm({ organizationId }: { organizationId: string }) {
  const online = useOnlineStatus();
  const projection = useCapabilityProjection();
  // The duties whose holder the case page admits.
  const opensCase =
    projection.status === 'ready' &&
    (projection.admitted.has('tertiary.application.review') ||
      projection.admitted.has('tertiary.offer.respond') ||
      projection.admitted.has('tertiary.enrolment.create'));
  const [offering, setOffering] = useState('');
  const [applicant, setApplicant] = useState('');
  const [kind, setKind] = useState('');
  const [file, setFile] = useState<ChosenFile | null>(null);
  const [caseId, setCaseId] = useState<string | null>(null);
  const { write, failure } = useSetupWrite<{ id: string }>((result) => setCaseId(result.id));
  const complete = offering && applicant && kind && file;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!complete || !online || write.isPending) return;
    setCaseId(null);
    write.mutate({
      path: 'applications',
      content: {
        organization_id: organizationId,
        offering_id: offering,
        applicant_ref: applicant,
        evidence: [
          { evidence_id: `file-${file.sha256.slice(0, 32)}`, kind, sha256: file.sha256, fields: {} },
        ],
      },
    });
  };

  return (
    <Box component="form" onSubmit={submit} aria-label="Application" sx={{ display: 'grid', gap: 2 }}>
      <PagedSelect
        path="programme-offerings"
        label="Programme offering"
        organizationId={organizationId}
        value={offering}
        optionLabel={(row) => row.title ?? row.id}
        onChange={setOffering}
      />
      <PagedSelect
        path="applicants"
        label="Applicant"
        organizationId={organizationId}
        value={applicant}
        optionLabel={(row) => row.name ?? row.id}
        onChange={setApplicant}
      />
      <EvidenceFileField kind={kind} file={file} onKind={setKind} onFile={setFile} />
      {failure && (
        <Alert severity="error" role="alert">
          {failure}
        </Alert>
      )}
      {caseId && (
        <Alert severity="success">
          Application recorded.{' '}
          {opensCase && (
            <Link component={RouterLink} to={`/tertiary/admissions/${caseId}`}>
              Open the application
            </Link>
          )}
        </Alert>
      )}
      <Box>
        <Button type="submit" variant="contained" disabled={!complete || !online || write.isPending}>
          Record application
        </Button>
      </Box>
    </Box>
  );
}

export default function ApplicationPage() {
  return (
    <SchoolPage title="New application">
      {(organizationId) => <ApplicationForm organizationId={organizationId} />}
    </SchoolPage>
  );
}
