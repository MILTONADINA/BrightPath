/** Feature 60 FR-024: the school names and withdraws its conduct approvers. */
import { useState } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button, Skeleton, Stack, Typography } from '@mui/material';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { useStepUp } from '@/components/web-session/useStepUp';
import { useAuth } from '@/contexts/AuthContext';
import { newIntentId } from '@/lib/domain-persistence/intent-id';
import { grantAdmission } from '../grant-access';
import { fetchGrantCandidates } from '../grants-api';
import { useAdminSchool } from './useAdminSchool';
import {
  fetchNominations,
  isDefiniteRefusal,
  loadError,
  sendApproverRequest,
  writeError,
  type ApproverRequest,
} from './approvers-api';
import { NameApproverForm } from './NameApproverForm';
import { NominationList } from './NominationList';

export default function ApproversPage() {
  const projection = useCapabilityProjection();
  const admitted = grantAdmission(projection).issue;
  const school = useAdminSchool(admitted);
  if (projection.status === 'loading' || school.isLoading)
    return <Skeleton aria-label="Loading access" />;
  if (school.isError)
    return (
      <Alert severity="error" action={<Button onClick={school.retry}>Retry</Button>}>
        {loadError(school.error)}
      </Alert>
    );
  if (!admitted || !school.id)
    return (
      <Alert severity="warning">
        Naming approvers is not available for this account or school.
      </Alert>
    );
  return <Approvers key={school.id} school={school.id} />;
}

function Approvers({ school }: { school: string }) {
  const { profile } = useAuth();
  const { runWithStepUp } = useStepUp();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [last, setLast] = useState<ApproverRequest | null>(null);
  const [notice, setNotice] = useState('');
  const list = useInfiniteQuery({
    queryKey: ['approver-nominations', profile?.tenant_id, school],
    queryFn: ({ pageParam }) => fetchNominations(school, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.next_cursor ?? undefined,
    retry: false,
  });
  const staff = useQuery({
    queryKey: ['approver-staff', profile?.tenant_id, school, search],
    queryFn: () => fetchGrantCandidates({ schoolId: school, q: search, page: 1, limit: 100 }),
    retry: false,
  });
  const write = useMutation({
    mutationFn: (request: ApproverRequest) =>
      runWithStepUp('ROLE_GRANT', () => sendApproverRequest(school, request)),
    retry: false,
    onSuccess: (_row, request) => {
      setLast(null);
      setNotice(request.kind === 'name' ? 'Approver named.' : 'Nomination withdrawn.');
      void queryClient.invalidateQueries({ queryKey: ['approver-nominations'] });
    },
  });
  const submit = (request: ApproverRequest) => {
    setNotice('');
    setLast(request);
    write.mutate(request);
  };
  const unresolved = write.isError && !isDefiniteRefusal(write.error);
  const people = staff.data?.data ?? [];
  const names = new Map(people.map((person) => [person.id, person.display_name ?? person.id]));
  const items = list.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <Box component="main" sx={{ p: { xs: 2, md: 3 }, maxWidth: 1000, mx: 'auto' }}>
      <Stack spacing={2}>
        <Typography variant="h4" component="h1">
          School approvers
        </Typography>
        <Typography>
          Name the colleague who may take each conduct step. Nobody can name themselves, and being
          an administrator does not let you take the step.
        </Typography>
        {notice && <Alert severity="success">{notice}</Alert>}
        {write.isError && (
          <Alert
            severity="error"
            action={
              unresolved && last ? (
                <Button onClick={() => write.mutate(last)}>Retry the same request</Button>
              ) : undefined
            }
          >
            {writeError(write.error)}
          </Alert>
        )}
        {list.isLoading && <Skeleton aria-label="Loading approvers" />}
        {list.isError && (
          <Alert
            severity="error"
            action={<Button onClick={() => void list.refetch()}>Retry</Button>}
          >
            {loadError(list.error)}
          </Alert>
        )}
        {list.isSuccess && items.length === 0 && (
          <Typography>No approver has been named at this school.</Typography>
        )}
        {items.length > 0 && (
          <NominationList
            items={items}
            names={names}
            busy={write.isPending || unresolved}
            onWithdraw={(nomination, reason) =>
              submit({
                kind: 'withdraw',
                id: nomination.id,
                body: { intent_id: newIntentId(), family: nomination.family, reason },
              })
            }
          />
        )}
        {list.hasNextPage && (
          <Button sx={{ minHeight: 48 }} onClick={() => void list.fetchNextPage()}>
            Show more
          </Button>
        )}
        {staff.isError && (
          <Alert
            severity="error"
            action={<Button onClick={() => void staff.refetch()}>Retry staff</Button>}
          >
            {loadError(staff.error)}
          </Alert>
        )}
        {list.isSuccess && (
          <NameApproverForm
            staff={people.filter((person) => person.id !== profile?.id)}
            search={search}
            onSearch={setSearch}
            disabled={write.isPending || unresolved}
            onName={(body) => submit({ kind: 'name', body: { ...body, intent_id: newIntentId() } })}
          />
        )}
      </Stack>
    </Box>
  );
}
