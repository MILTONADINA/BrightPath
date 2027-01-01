/**
 * FR-002 (J094): one person drafts an academic period version, another
 * publishes it. The server refuses publication by the author.
 */
import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Typography from '@mui/material/Typography';
import { ReadFailure, WriteFailure } from '@/components/tertiary/request-feedback';
import { useAuth } from '@/contexts/AuthContext';
import { PERIOD_DATES, listPeriodDrafts, publishPeriod } from '@/lib/api/tertiary-academic-periods';
import { PeriodDraftForm } from './PeriodDraftForm';

function Drafts({ organizationId }: { organizationId: string }) {
  const client = useQueryClient();
  const [after, setAfter] = useState<string>();
  const sending = useRef(false);
  const drafts = useQuery({
    queryKey: ['academic-period-drafts', organizationId, after],
    queryFn: () => listPeriodDrafts(organizationId, after),
    refetchOnMount: 'always',
  });
  const publish = useMutation({
    mutationFn: publishPeriod,
    onSettled: () => { sending.current = false; },
    onSuccess: () => client.invalidateQueries({ queryKey: ['academic-period-drafts'] }),
  });

  if (drafts.isError) return <ReadFailure error={drafts.error} onRetry={() => void drafts.refetch()} />;
  if (drafts.isPending || drafts.isFetching) return <Typography role="status">Loading drafts</Typography>;

  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <WriteFailure error={publish.error} />
      {publish.isSuccess && <Typography role="status">Published.</Typography>}
      {drafts.data.items.length === 0 && <Typography>No academic period drafts yet.</Typography>}
      {drafts.data.items.map((draft) => (
        <Card key={draft.intent_id} variant="outlined">
          <CardContent sx={{ display: 'grid', gap: 1 }}>
            <Typography variant="h6" component="h3">
              {`${draft.period_key}, version ${draft.payload.base_version + 1}`}
            </Typography>
            <Typography variant="body2">
              {[draft.payload.model, draft.payload.timezone].filter(Boolean).join(', ')}
            </Typography>
            {PERIOD_DATES.filter(([key]) => draft.payload[key]).map(([key, label]) => (
              <Typography key={key} variant="body2">{`${label}: ${draft.payload[key]}`}</Typography>
            ))}
            <Button
              variant="outlined"
              disabled={publish.isPending}
              onClick={() => {
                if (sending.current) return;
                sending.current = true;
                publish.mutate(draft.payload);
              }}
              sx={{ minHeight: 48, justifySelf: 'start' }}
            >
              Publish
            </Button>
          </CardContent>
        </Card>
      ))}
      {after && <Button onClick={() => setAfter(undefined)}>First page</Button>}
      {drafts.data.next_cursor && <Button onClick={() => setAfter(drafts.data.next_cursor ?? undefined)}>Next page</Button>}
    </Box>
  );
}

export default function AcademicPeriodsPage() {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  return (
    <Box sx={{ p: { xs: 2, md: 3 }, display: 'grid', gap: 3, maxWidth: 900 }}>
      <Typography variant="h4" component="h1">Academic periods</Typography>
      {organizationId ? (
        <>
          <Typography variant="h5" component="h2">Draft a version</Typography>
          <PeriodDraftForm key={organizationId} organizationId={organizationId} />
          <Typography variant="h5" component="h2">Drafts</Typography>
          <Drafts key={`drafts-${organizationId}`} organizationId={organizationId} />
        </>
      ) : (
        <Typography role="alert">Choose a school first.</Typography>
      )}
    </Box>
  );
}
