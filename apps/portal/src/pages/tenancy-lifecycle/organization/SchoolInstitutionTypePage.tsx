/**
 * Feature 24 SV-8 (audit J049): the institution owner drafts each school's type;
 * another person publishes it.
 * The server admits only the recorded owner after a step-up; online only.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutline';
import HelpOutline from '@mui/icons-material/HelpOutline';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useStepUp } from '@/components/web-session/useStepUp';
import { isBffSessionMode } from '@/lib/web-session/session-mode';
import { DENIED_COPY, OFFLINE_COPY, isDenied, refusalCode } from '../lifecycle-screen-shared';
import OwnerStepUpGate from './OwnerStepUpGate';
import { useOnline } from './organization-screen-shared';
import SchoolInstitutionTypeDialog from './SchoolInstitutionTypeDialog';
import { listSchoolTypes, type SchoolTypeRow } from './schoolInstitutionTypeApi';

export default function SchoolInstitutionTypePage() {
  return (
    <OwnerStepUpGate>
      <SchoolTypes />
    </OwnerStepUpGate>
  );
}

function SchoolTypes() {
  const online = useOnline();
  const { requestStepUp } = useStepUp();
  const [picking, setPicking] = useState<SchoolTypeRow | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const schools = useInfiniteQuery({
    queryKey: ['tenancy-lifecycle', 'school-institution-types'],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => listSchoolTypes(pageParam),
    getNextPageParam: (last) => last.meta.nextCursor ?? undefined,
    retry: false,
  });
  const pages = schools.data?.pages ?? [];
  const rows = pages.flatMap((page) => page.data);
  const choices = pages[pages.length - 1]?.institution_types ?? [];
  const names = new Map(choices.map(({ code, name }) => [code, name]));

  const retry = async () => {
    // FR-009e: a lapsed step-up is answered as not granted; ask again.
    if (isDenied(schools.error) && isBffSessionMode() && !(await requestStepUp('TENANT_LIFECYCLE'))) return;
    await schools.refetch();
  };
  const failure =
    refusalCode(schools.error) === 'RELEASE.OPERATION.DISABLED'
      ? "This is not available in your school's release."
      : isDenied(schools.error)
        ? DENIED_COPY
        : 'Could not load. Try again.';

  return (
    <Box component="main" aria-labelledby="school-types-title" sx={{ p: { xs: 2, md: 3 } }}>
      <Typography id="school-types-title" variant="h4" component="h1" gutterBottom>
        School types
      </Typography>
      {!online && (
        <Alert severity="warning" role="status" sx={{ mb: 2 }}>
          {OFFLINE_COPY}
        </Alert>
      )}
      {notice && (
        <Alert severity="success" role="status" sx={{ mb: 2 }}>
          {notice}
        </Alert>
      )}
      {schools.isLoading && <Typography role="status">Loading schools…</Typography>}
      {schools.isError && (
        <Alert
          severity="error"
          role="alert"
          sx={{ mb: 2 }}
          action={
            <Button color="inherit" sx={{ minHeight: 48 }} onClick={() => void retry()}>
              Try again
            </Button>
          }
        >
          {failure}
        </Alert>
      )}
      {schools.isSuccess && rows.length === 0 && <Alert severity="info">No schools are listed for you.</Alert>}
      {rows.length > 0 && (
        <List aria-label="Schools">
          {rows.map((school) => (
            <ListItem key={school.organization_id} divider sx={{ flexWrap: 'wrap', gap: 2 }}>
              <Box sx={{ flexGrow: 1, overflowWrap: 'anywhere' }}>
                <Typography>{school.name}</Typography>
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                  {school.institution_type ? <CheckCircleOutline fontSize="small" /> : <HelpOutline fontSize="small" />}
                  <Typography variant="body2">
                    {school.institution_type ? names.get(school.institution_type) ?? school.institution_type : 'Not classified'}
                  </Typography>
                </Stack>
                {!school.institution_type && school.draft_institution_type && (
                  <Typography variant="body2">
                    {`${names.get(school.draft_institution_type) ?? school.draft_institution_type} is waiting for another person to publish it.`}
                  </Typography>
                )}
              </Box>
              {!school.institution_type && (
                <Button
                  variant="outlined"
                  sx={{ minHeight: 48 }}
                  disabled={!online}
                  aria-label={`Choose type for ${school.name}`}
                  onClick={() => setPicking(school)}
                >
                  Choose type
                </Button>
              )}
            </ListItem>
          ))}
        </List>
      )}
      {schools.hasNextPage && (
        <Button sx={{ minHeight: 48 }} disabled={schools.isFetchingNextPage} onClick={() => void schools.fetchNextPage()}>
          Show more schools
        </Button>
      )}
      {picking && (
        <SchoolInstitutionTypeDialog
          key={picking.organization_id}
          school={picking}
          choices={choices}
          online={online}
          onClose={() => setPicking(null)}
          onPicked={(name) => {
            setNotice(`${name} is saved for ${picking.name}. Another person must publish it under Institution setup.`);
            setPicking(null);
            void schools.refetch();
          }}
        />
      )}
    </Box>
  );
}
