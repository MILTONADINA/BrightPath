import { Alert, Button, Card, CardContent, Stack, Typography } from '@mui/material';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Link as RouterLink } from 'react-router-dom';
import { useStepUp } from '@/components/web-session/useStepUp';
import { useAuth } from '@/contexts/AuthContext';
import { planError, readContract } from '@/lib/api/plan-features';

export function SchoolContract() {
  const { profile } = useAuth();
  const { runWithStepUp } = useStepUp();
  const query = useInfiniteQuery({
    queryKey: ['school-contract', profile?.tenant_id, profile?.id],
    queryFn: ({ pageParam }) => runWithStepUp('TENANT_LIFECYCLE', () => readContract(pageParam)),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page?.features_next ?? undefined,
    enabled: Boolean(profile?.tenant_id && profile.id),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  const plan = query.data?.pages[0];
  const features = query.data?.pages.flatMap((page) => page?.features ?? []) ?? [];
  return (
    <Card variant="outlined">
      <CardContent>
        <Stack spacing={1} aria-live="polite">
          <Typography component="h2" variant="h6">School plan</Typography>
          {query.isError && !query.isFetchNextPageError ? (
            <Alert severity="error" action={<Button onClick={() => void query.refetch()}>Retry</Button>}>
              {planError(query.error)}
            </Alert>
          ) : query.isPending ? (
            <Typography>{profile?.tenant_id ? 'Loading contract…' : 'School account unavailable.'}</Typography>
          ) : (
            <>
              {!plan?.in_force && <Typography>No plan is in force.</Typography>}
              {plan && (
                <Stack spacing={0.5}>
                  <Typography fontWeight={600}>{plan.school} · {plan.plan_code}</Typography>
                  <Typography>State: {plan.status}</Typography>
                  {!!features.length && <Typography>Included features: {features.join(', ')}</Typography>}
                  {query.isFetchNextPageError && <Alert severity="error">{planError(query.error)}</Alert>}
                  {query.hasNextPage && (
                    <Button
                      disabled={query.isFetchingNextPage}
                      onClick={() => void query.fetchNextPage()}
                      sx={{ alignSelf: 'flex-start' }}
                    >
                      Show more features
                    </Button>
                  )}
                  <Typography>Start: {new Date(plan.started_at).toLocaleString()}</Typography>
                  <Typography>End: {new Date(plan.expires_at).toLocaleString()}</Typography>
                </Stack>
              )}
              <Button component={RouterLink} to="/settings/billing/standing" sx={{ alignSelf: 'flex-start' }}>
                Subscription standing and cancellation
              </Button>
            </>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}
