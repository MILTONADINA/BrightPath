/**
 * The memberships of the chosen cohort, one keyset page at a time (feature 31
 * FR-043). The withdrawal link is shown only when the projection admits the
 * operation of that page. A failed read is never shown as an empty cohort.
 */
import { useInfiniteQuery } from '@tanstack/react-query';
import { Link as RouterLink } from 'react-router-dom';
import { Alert, Button, CircularProgress, List, ListItem, ListItemText, Stack, Typography } from '@mui/material';
import { backendApi } from '@/lib/api/backend-api-client';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { projectionAdmits } from '@/pages/admin/role-grants/grant-access';
import { readProblem, WITHDRAW_OPERATION } from './enrolment-acts.strings';

type Member = {
  id: string;
  first_name: string | null;
  last_name: string | null;
  admission_number: string | null;
  effective_from: string;
  ended_on: string | null;
};
type MemberPage = { data: Member[]; meta: { nextCursor: string | null } };

const PAGE_SIZE = 50;
const FIRST_PAGE: string | null = null;
const targetSx = { minBlockSize: 48 } as const;

export function CohortMembers({ cohortId }: { cohortId: string }) {
  const canWithdraw = projectionAdmits(useCapabilityProjection(), WITHDRAW_OPERATION);
  const members = useInfiniteQuery({
    queryKey: ['enrol-members', cohortId],
    queryFn: async ({ pageParam }) => {
      const params = { cohort_version_id: cohortId, limit: PAGE_SIZE, ...(pageParam ? { cursor: pageParam } : {}) };
      return (await backendApi.get<MemberPage>('/enrolment-memberships', { params })).data;
    },
    initialPageParam: FIRST_PAGE,
    getNextPageParam: (page) => page.meta.nextCursor ?? undefined,
    retry: false,
  });
  const rows = members.data?.pages.flatMap((page) => page.data) ?? [];

  return (
    <Stack spacing={1} component="section" aria-labelledby="cohort-members-title">
      <Typography id="cohort-members-title" variant="h6" component="h2">
        Learners in this class or cohort
      </Typography>
      {members.isLoading && <CircularProgress aria-label="Loading learners of this class" />}
      {members.isError && (
        <Alert
          severity="error"
          role="alert"
          action={
            <Button onClick={() => void members.refetch()} sx={targetSx}>
              Retry
            </Button>
          }
        >
          {readProblem(members.error)}
        </Alert>
      )}
      {members.isSuccess && rows.length === 0 && <Alert severity="info">No learner is enrolled here yet.</Alert>}
      {rows.length > 0 && (
        <List aria-label="Enrolled learners">
          {rows.map((member) => {
            const name = member.last_name ? `${member.first_name} ${member.last_name}` : 'a removed learner';
            const who = member.last_name
              ? `${member.last_name}, ${member.first_name} (${member.admission_number})`
              : 'Learner record removed';
            const ended = member.ended_on ? ` Ended ${member.ended_on}.` : '';
            return (
              <ListItem key={member.id} disableGutters sx={{ flexWrap: 'wrap', gap: 1 }}>
                <ListItemText primary={`${who}, from ${member.effective_from}.${ended}`} />
                {canWithdraw && (
                  <Button
                    component={RouterLink}
                    to={`/academic/enrollments/${member.id}/withdraw`}
                    aria-label={member.ended_on ? `See the withdrawal of ${name}` : `Withdraw ${name}`}
                    sx={targetSx}
                  >
                    {member.ended_on ? 'See the withdrawal' : 'Withdraw'}
                  </Button>
                )}
              </ListItem>
            );
          })}
        </List>
      )}
      {members.hasNextPage && (
        <Button
          variant="outlined"
          onClick={() => void members.fetchNextPage()}
          disabled={members.isFetchingNextPage}
          sx={targetSx}
        >
          Show more learners
        </Button>
      )}
    </Stack>
  );
}
