/**
 * b0101: drafts of the selected school. Publication is offered only where the
 * server marks the draft publishable: the newest one, drafted by someone else.
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Typography from '@mui/material/Typography';
import { ReadFailure } from '@/components/tertiary/request-feedback';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { fetchPage, type Draft, type DraftKind } from './setup-api';
import { useSetupWrite } from './useSetupWrite';

const shown = (value: unknown) => (Array.isArray(value) ? value.join(', ') : String(value));

export function DraftList({ kind, organizationId }: { kind: DraftKind; organizationId: string }) {
  const online = useOnlineStatus();
  const [after, setAfter] = useState<string | null>(null);
  const { write, failure } = useSetupWrite();
  const drafts = useQuery({
    queryKey: ['tertiary-setup', `${kind}-drafts`, organizationId, after],
    queryFn: () => fetchPage<Draft>(`${kind}-drafts`, organizationId, after),
    refetchOnWindowFocus: false,
    retry: false,
  });
  if (drafts.isError) {
    return <ReadFailure error={drafts.error} onRetry={() => void drafts.refetch()} />;
  }
  if (drafts.isPending) return <Typography role="status">Loading drafts</Typography>;
  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      {failure && (
        <Alert severity="error" role="alert">
          {failure}
        </Alert>
      )}
      {drafts.data.data.length === 0 && <Typography>No drafts yet.</Typography>}
      {drafts.data.data.map((draft) => (
        <Card key={draft.id} variant="outlined">
          <CardContent sx={{ display: 'grid', gap: 1 }}>
            <Typography variant="h6" component="h3">
              {`${shown(draft.content.title ?? draft.subject_key)}, draft ${draft.version}`}
            </Typography>
            {Object.entries((draft.content.body ?? draft.content) as Record<string, unknown>)
              .filter(([key]) => key !== 'programme_ref')
              .map(([key, value]) => (
                <Typography key={key} variant="body2">
                  {`${key.split('_').join(' ')}: ${shown(value)}`}
                </Typography>
              ))}
            {draft.publishable && (
              <Button
                variant="outlined"
                disabled={!online || write.isPending}
                sx={{ minHeight: 48, justifySelf: 'start' }}
                onClick={() =>
                  write.mutate({
                    path: `${kind}-drafts/${encodeURIComponent(draft.id)}/publication`,
                    content: { organization_id: organizationId, draft_version: draft.version },
                  })
                }
              >
                Publish draft
              </Button>
            )}
          </CardContent>
        </Card>
      ))}
      {after && <Button onClick={() => setAfter(null)}>First page</Button>}
      {drafts.data.next_cursor && (
        <Button onClick={() => setAfter(drafts.data.next_cursor)}>Next page</Button>
      )}
    </Box>
  );
}
