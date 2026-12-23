import { useRef, useState } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button, Skeleton, Stack, TextField, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useStepUp } from '@/components/web-session/useStepUp';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useUnsavedInputGuard } from '@/hooks/useUnsavedInputGuard';
import { GRANTS_PATH } from '../grant-access';
import { fetchGrantCandidates } from '../grants-api';
import { GrantRequestStatus } from '../GrantRequestStatus';
import {
  approverError,
  EMPTY_NAMING,
  fetchNominations,
  isDefiniteApproverRefusal,
  releaseRefusal,
  sendApproverRequest,
  type ApproverRequest,
} from './approvers-api';
import { NameApproverForm } from './NameApproverForm';
import { NominationList } from './NominationList';

export function NamedApproversWorkspace({
  school,
  access,
}: {
  school: string;
  access: { issue: boolean; revoke: boolean };
}) {
  const { profile } = useAuth();
  const { runWithStepUp } = useStepUp();
  const queryClient = useQueryClient();
  const isOnline = useOnlineStatus();
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState(EMPTY_NAMING);
  const [lastRequest, setLastRequest] = useState<ApproverRequest | null>(null);
  const [notice, setNotice] = useState('');
  const resultRef = useRef<HTMLDivElement>(null);
  useUnsavedInputGuard(
    !!lastRequest || Object.values(draft).some(Boolean),
    JSON.stringify([lastRequest, draft])
  );
  const nominations = useInfiniteQuery({
    queryKey: ['named-approvers', profile?.tenant_id, school],
    queryFn: ({ pageParam }) => fetchNominations(school, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    retry: false,
  });
  const staff = useQuery({
    queryKey: ['approver-staff', profile?.tenant_id, school, search],
    queryFn: () => fetchGrantCandidates({ schoolId: school, q: search, page: 1, limit: 100 }),
    enabled: access.issue,
    retry: false,
  });
  const mutation = useMutation({
    mutationFn: (request: ApproverRequest) =>
      runWithStepUp('ROLE_GRANT', () => sendApproverRequest(school, request)),
    retry: false,
    onSuccess: (_result, request) => {
      setLastRequest(null);
      if (request.kind === 'name') setDraft(EMPTY_NAMING);
      setNotice(request.kind === 'name' ? 'Approver named.' : 'Approver withdrawn.');
      void queryClient.invalidateQueries({ queryKey: ['named-approvers'] });
    },
    onSettled: () => {
      setTimeout(() => resultRef.current?.focus(), 0);
    },
  });
  const submit = (request: ApproverRequest) => {
    setNotice('');
    setLastRequest(request);
    mutation.mutate(request);
  };
  const pending = !!lastRequest;
  const people = staff.data?.data ?? [];
  const names = new Map(people.map((person) => [person.id, person.display_name]));
  const items = nominations.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <Box component="main" sx={{ p: { xs: 2, md: 3 }, maxWidth: 1000, mx: 'auto' }}>
      <Stack spacing={2}>
        <Button
          component={RouterLink}
          to={GRANTS_PATH}
          sx={{ alignSelf: 'flex-start', minHeight: 48 }}
        >
          Back to School access
        </Button>
        <Typography variant="h4" component="h1">
          Named approvers
        </Typography>
        <Typography>
          Name the people who approve admissions settings. A named person cannot approve their own
          work. Changes need a connection.
        </Typography>
        {!isOnline && (
          <Alert severity="warning">Changes need a connection. Reconnect before retrying.</Alert>
        )}
        <GrantRequestStatus
          ref={resultRef}
          notice={notice}
          error={mutation.isError ? approverError(mutation.error) : null}
          busy={mutation.isPending}
          pending={pending}
          online={isOnline}
          canCorrect={isDefiniteApproverRefusal(mutation.error)}
          onRetry={() => lastRequest && mutation.mutate(lastRequest)}
          onCorrect={() => {
            mutation.reset();
            setLastRequest(null);
          }}
        />
        {access.issue && (
          <>
            <TextField
              label="Search staff"
              value={search}
              disabled={pending}
              slotProps={{ htmlInput: { maxLength: 100 } }}
              onChange={(event) => setSearch(event.target.value)}
            />
            {staff.isLoading && <Skeleton aria-label="Loading staff" />}
            {staff.isError && (
              <Alert severity="error">
                Could not load. Try again.{' '}
                <Button sx={{ minHeight: 48 }} onClick={() => void staff.refetch()}>
                  Retry staff lookup
                </Button>
              </Alert>
            )}
            {staff.data?.meta.hasMore && (
              <Typography>More staff match. Search by name to narrow the list.</Typography>
            )}
            <NameApproverForm
              people={people.filter((person) => person.id !== profile?.id)}
              draft={draft}
              disabled={!isOnline || pending}
              onChange={setDraft}
              onSubmit={(body) => submit({ kind: 'name', body })}
            />
          </>
        )}
        <Typography variant="h5" component="h2">
          This school’s nominations
        </Typography>
        {nominations.isLoading && <Skeleton aria-label="Loading nominations" />}
        {nominations.isError && (
          <Alert
            severity="error"
            action={
              <Button sx={{ minHeight: 48 }} onClick={() => void nominations.refetch()}>
                Retry
              </Button>
            }
          >
            {releaseRefusal(nominations.error) ?? 'Could not load. Try again.'}
          </Alert>
        )}
        {nominations.data && (
          <NominationList
            items={items}
            names={names}
            selfId={profile?.id}
            canWithdraw={access.revoke && isOnline && !pending}
            onWithdraw={(request) => submit(request)}
          />
        )}
        {nominations.hasNextPage && (
          <Button
            sx={{ minHeight: 48 }}
            disabled={nominations.isFetchingNextPage}
            onClick={() => void nominations.fetchNextPage()}
          >
            Show more nominations
          </Button>
        )}
      </Stack>
    </Box>
  );
}
