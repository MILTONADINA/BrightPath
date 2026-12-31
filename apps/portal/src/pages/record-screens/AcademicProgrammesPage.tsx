/**
 * Academic programmes (STRUCT-PROG-001..003): programmes in force, drafts and
 * publication by the school-named approver. The server decides who may act.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { AcademicEmpty, AcademicLoading, AcademicOfflineBanner } from '@/pages/academic/versions/AcademicVersionStates';
import { useOnline } from '@/pages/academic/versions/academic-version-helpers';
import { Failure } from './RecordStates';
import { callOperation, type OperationKey } from './recordApi';
import { useRecordAction } from './useRecordAction';
import { AcademicProgrammeForm } from './AcademicProgrammeForm';
import type { ProgrammeDraftItem, ProgrammeItem, ProgrammePage } from './programmeApi';

function usePages<T>(key: OperationKey, organizationId: string, online: boolean) {
  return useInfiniteQuery({
    queryKey: ['academic-programmes', organizationId, key],
    enabled: online,
    retry: false,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      callOperation<ProgrammePage<T>>(key, { params: { organization_id: organizationId, limit: 50, cursor: pageParam } }),
    getNextPageParam: (last) => last.next_cursor ?? undefined,
  });
}

function Programmes({ organizationId, online }: { organizationId: string; online: boolean }) {
  const programmes = usePages<ProgrammeItem>('AcademicProgrammeController_list', organizationId, online);
  const drafts = usePages<ProgrammeDraftItem>('AcademicProgrammeController_drafts', organizationId, online);
  const [base, setBase] = useState<ProgrammeItem | null>(null);
  const publish = useRecordAction<string>(
    (draftId, intent) =>
      callOperation('AcademicProgrammeController_publish', {
        path: { draftId },
        data: { organization_id: organizationId },
        headers: { 'Idempotency-Key': intent },
      }),
    ['academic-programmes', organizationId],
  );

  const rows = programmes.data?.pages.flatMap((p) => p.items) ?? [];
  const pending = drafts.data?.pages.flatMap((p) => p.items).filter((d) => d.published_version_no === null) ?? [];

  return (
    <Stack spacing={3}>
      <Box component="section" aria-labelledby="programmes-in-force">
        <Typography id="programmes-in-force" component="h2" variant="h6">
          Programmes
        </Typography>
        {programmes.isLoading && <AcademicLoading label="Loading programmes" />}
        {programmes.isError && <Failure error={programmes.error} />}
        {programmes.isSuccess && rows.length === 0 && <AcademicEmpty>No programme yet.</AcademicEmpty>}
        <List>
          {rows.map((p) => (
            <ListItem key={p.id} disableGutters sx={{ gap: 1, flexWrap: 'wrap' }}>
              <ListItemText
                primary={`${p.name} · ${p.code}`}
                secondary={`${p.program_type}, ${p.duration_years} years, ${p.total_credits} credits${p.is_offered === false ? ', not offered' : ''}`}
              />
              <Button disabled={!online} onClick={() => setBase(p)}>
                Change
              </Button>
            </ListItem>
          ))}
        </List>
        {programmes.hasNextPage && <Button onClick={() => void programmes.fetchNextPage()}>More programmes</Button>}
      </Box>
      <Box component="section" aria-labelledby="programme-drafts">
        <Typography id="programme-drafts" component="h2" variant="h6">
          Drafts waiting for publication
        </Typography>
        {drafts.isLoading && <AcademicLoading label="Loading drafts" />}
        {drafts.isError && <Failure error={drafts.error} />}
        {drafts.isSuccess && pending.length === 0 && <AcademicEmpty>No draft is waiting.</AcademicEmpty>}
        {publish.isError && <Failure error={publish.error} />}
        <List>
          {pending.map((d) => (
            <ListItem key={d.id} disableGutters sx={{ gap: 1, flexWrap: 'wrap' }}>
              <ListItemText
                primary={`${d.name} · ${d.code}`}
                secondary={`Takes effect ${new Date(d.effective_from).toLocaleString()}. ${d.reason}`}
              />
              <Button disabled={!online || publish.isPending} onClick={() => publish.mutate(d.id)}>
                Publish
              </Button>
            </ListItem>
          ))}
        </List>
        {drafts.hasNextPage && <Button onClick={() => void drafts.fetchNextPage()}>More drafts</Button>}
      </Box>
      <AcademicProgrammeForm
        key={base?.id ?? 'new'}
        organizationId={organizationId}
        base={base}
        online={online}
        onDone={() => setBase(null)}
      />
    </Stack>
  );
}

export default function AcademicProgrammesPage() {
  const online = useOnline();
  const organizationId = useAuth().getCurrentOrganizationId();
  return (
    <Box component="main" aria-labelledby="academic-programmes-title" sx={{ p: { xs: 2, md: 3 } }}>
      <Typography id="academic-programmes-title" variant="h4" component="h1" gutterBottom>
        Academic programmes
      </Typography>
      <AcademicOfflineBanner online={online} />
      {organizationId ? (
        <Programmes organizationId={organizationId} online={online} />
      ) : (
        <Alert severity="info">No school is selected for this account.</Alert>
      )}
    </Box>
  );
}
