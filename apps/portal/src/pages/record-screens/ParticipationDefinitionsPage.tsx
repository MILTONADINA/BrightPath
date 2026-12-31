/**
 * Feature 63 FR-017: participation indicator definitions. Draft, publication by
 * a second school-named person and the published versions. Online only.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { AcademicEmpty, AcademicLoading, AcademicOfflineBanner } from '@/pages/academic/versions/AcademicVersionStates';
import { useOnline } from '@/pages/academic/versions/academic-version-helpers';
import { Failure } from './RecordStates';
import { callOperation, type OperationKey } from './recordApi';
import { useRecordAction } from './useRecordAction';
import { ParticipationDefinitionForm } from './ParticipationDefinitionForm';

interface Definition {
  code: string;
  inputs: string[];
  windowDays: number;
  permittedUse: string;
  effectiveFrom: string;
  effectiveTo: string | null;
}
interface Draft extends Definition {
  draftId: string;
  status: 'DRAFT' | 'PUBLISHED';
}
interface Version extends Definition {
  definitionId: string;
  version: number;
}
interface Page<T> {
  data: T[];
  meta: { hasMore: boolean; nextCursor: string | null };
}

const describe = (d: Definition) =>
  `${d.inputs.join(', ')} over ${d.windowDays} days, from ${new Date(d.effectiveFrom).toLocaleDateString()}. ${d.permittedUse}`;

function usePages<T>(key: OperationKey, schoolId: string, online: boolean) {
  return useInfiniteQuery({
    queryKey: ['participation-definitions', schoolId, key],
    enabled: online,
    retry: false,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => callOperation<Page<T>>(key, { params: { schoolId, limit: 25, after: pageParam } }),
    getNextPageParam: (last) => last.meta.nextCursor ?? undefined,
  });
}

function Definitions({ schoolId, online }: { schoolId: string; online: boolean }) {
  const drafts = usePages<Draft>('ParticipationDefinitionController_listDrafts', schoolId, online);
  const versions = usePages<Version>('ParticipationDefinitionController_listVersions', schoolId, online);
  const [evidence, setEvidence] = useState({ reason: '', evidence_ref: '', evidence_provenance: '' });
  const publish = useRecordAction<{ draftId: string; body: object }>(
    ({ draftId, body }, intent_id) =>
      callOperation('ParticipationDefinitionController_publish', {
        path: { draftId },
        params: { schoolId },
        data: { ...body, intent_id },
      }),
    ['participation-definitions', schoolId],
  );

  const pending = drafts.data?.pages.flatMap((p) => p.data).filter((d) => d.status === 'DRAFT') ?? [];
  const published = versions.data?.pages.flatMap((p) => p.data) ?? [];
  const evidenceReady = Object.values(evidence).every((v) => v.trim() !== '');

  return (
    <Stack spacing={3}>
      <Box component="section" aria-labelledby="participation-versions">
        <Typography id="participation-versions" component="h2" variant="h6">
          Approved versions
        </Typography>
        {versions.isLoading && <AcademicLoading label="Loading versions" />}
        {versions.isError && <Failure error={versions.error} />}
        {versions.isSuccess && published.length === 0 && <AcademicEmpty>No approved definition yet.</AcademicEmpty>}
        <List>
          {published.map((v) => (
            <ListItem key={v.definitionId} disableGutters>
              <ListItemText primary={`${v.code}, version ${v.version}`} secondary={describe(v)} />
            </ListItem>
          ))}
        </List>
        {versions.hasNextPage && <Button onClick={() => void versions.fetchNextPage()}>More versions</Button>}
      </Box>
      <Box component="section" aria-labelledby="participation-drafts">
        <Typography id="participation-drafts" component="h2" variant="h6">
          Drafts waiting for publication
        </Typography>
        {drafts.isLoading && <AcademicLoading label="Loading drafts" />}
        {drafts.isError && <Failure error={drafts.error} />}
        {drafts.isSuccess && pending.length === 0 && <AcademicEmpty>No draft is waiting.</AcademicEmpty>}
        {publish.isError && <Failure error={publish.error} />}
        {pending.length > 0 && (
          <Stack spacing={2} sx={{ maxWidth: 560, my: 2 }}>
            {(
              [
                ['reason', 'Reason for publishing'],
                ['evidence_ref', 'Evidence reference'],
                ['evidence_provenance', 'Where the evidence comes from'],
              ] as const
            ).map(([name, label]) => (
              <TextField
                key={name}
                label={label}
                value={evidence[name]}
                onChange={(e) => setEvidence((old) => ({ ...old, [name]: e.target.value }))}
              />
            ))}
          </Stack>
        )}
        <List>
          {pending.map((d) => (
            <ListItem key={d.draftId} disableGutters sx={{ flexWrap: 'wrap', gap: 1 }}>
              <ListItemText primary={d.code} secondary={describe(d)} />
              <Button
                disabled={!online || !evidenceReady || publish.isPending}
                onClick={() => publish.mutate({ draftId: d.draftId, body: evidence })}
              >
                Publish
              </Button>
            </ListItem>
          ))}
        </List>
        {drafts.hasNextPage && <Button onClick={() => void drafts.fetchNextPage()}>More drafts</Button>}
      </Box>
      <ParticipationDefinitionForm
        schoolId={schoolId}
        online={online}
        corrects={published.map((v) => ({ value: v.definitionId, label: `${v.code}, version ${v.version}` }))}
      />
    </Stack>
  );
}

export default function ParticipationDefinitionsPage() {
  const online = useOnline();
  const schoolId = useAuth().getCurrentOrganizationId();
  return (
    <Box component="main" aria-labelledby="participation-title" sx={{ p: { xs: 2, md: 3 } }}>
      <Typography id="participation-title" variant="h4" component="h1" gutterBottom>
        Participation indicators
      </Typography>
      <AcademicOfflineBanner online={online} />
      {schoolId ? <Definitions schoolId={schoolId} online={online} /> : <Alert severity="info">No school is selected for this account.</Alert>}
    </Box>
  );
}
