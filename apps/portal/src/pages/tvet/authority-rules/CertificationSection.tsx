/**
 * J160: pick a programme of the school, read its certification rule versions,
 * and (for a person who may version them) draft and publish the next one.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { AuthorityDraftList } from './AuthorityDraftList';
import { fetchProgrammeChoices } from './authorityDraftsApi';
import { CertificationDraftForm } from './CertificationDraftForm';
import { CompositionRuleDisplay } from './CompositionRuleDisplay';
import { DraftReadFailure } from './draftFeedback';
import { usePagedList } from './usePagedList';

export function CertificationSection({
  organizationId,
  linkedProgrammeId,
  writes,
  reads,
}: {
  organizationId: string;
  linkedProgrammeId: string | null;
  writes: boolean;
  reads: boolean;
}) {
  const [picked, setPicked] = useState('');
  const programmes = usePagedList(
    ['programmes', organizationId],
    (cursor) => fetchProgrammeChoices(organizationId, cursor),
    reads
  );
  const programmeId = picked || linkedProgrammeId;
  const listed = programmes.items.some((p) => p.id === programmeId);

  return (
    <>
      {programmes.isError && (
        <DraftReadFailure error={programmes.error} onRetry={programmes.retry} />
      )}
      {programmes.items.length > 0 && (
        <TextField
          select
          label="Programme"
          value={listed ? programmeId : ''}
          onChange={(event) => setPicked(event.target.value)}
        >
          {programmes.items.map((programme) => (
            <MenuItem key={programme.id} value={programme.id}>
              {programme.name}
            </MenuItem>
          ))}
        </TextField>
      )}
      {programmeId ? (
        <CompositionRuleDisplay organizationId={organizationId} programmeId={programmeId} />
      ) : (
        <Alert severity="info">Choose a programme to see its certification rules.</Alert>
      )}
      {writes && programmeId && (
        <CertificationDraftForm
          key={programmeId}
          organizationId={organizationId}
          programmeId={programmeId}
        />
      )}
      {writes && <AuthorityDraftList family="certification-rule" organizationId={organizationId} />}
    </>
  );
}
