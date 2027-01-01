import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Button, Card, CardContent, CircularProgress, Typography } from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import { FieldsDialog } from '@/components/governed/FieldsDialog';
import { LoadFailure } from '../governance/research/DraftsList';
import { loadDrafts, sendPublication, type ProgrammeDraft } from './programme-api';

const describe = (d: ProgrammeDraft) =>
  `${d.name} (${d.code}): ${d.program_type}, ${d.duration_years} years, ${d.total_credits} credits, ` +
  `${d.is_offered ? 'offered' : 'not offered'}, from ${d.effective_from}. Reason: ${d.reason}`;

/** Only the newest unpublished draft of a programme can be published. */
function newestOpen(drafts: ProgrammeDraft[]) {
  const newest = new Map<string, ProgrammeDraft>();
  for (const draft of drafts) {
    const seen = newest.get(draft.programme_id);
    if (!seen || seen.created_at < draft.created_at) newest.set(draft.programme_id, draft);
  }
  return [...newest.values()].filter((d) => d.published_version_no === null);
}

function Publishing({ school, me }: { school: string; me: string | undefined }) {
  const drafts = useQuery({
    queryKey: ['programme-drafts', school],
    retry: false,
    queryFn: () => loadDrafts(school),
  });
  const [chosen, setChosen] = useState<ProgrammeDraft | null>(null);
  const [saved, setSaved] = useState(false);
  if (drafts.error)
    return <LoadFailure error={drafts.error} onRetry={() => void drafts.refetch()} />;
  if (!drafts.data) return <CircularProgress aria-label="Loading" />;
  const open = newestOpen(drafts.data);
  return (
    <Box>
      {saved && <Alert severity="success">Published.</Alert>}
      {open.length === 0 && <Typography color="text.secondary">No draft is waiting.</Typography>}
      {open.map((draft) => (
        <Card key={draft.id} variant="outlined" sx={{ mb: 1 }}>
          <CardContent>
            <Typography>{describe(draft)}</Typography>
            {draft.drafted_by === me ? (
              <Typography color="text.secondary">
                You drafted this. Another person must publish it.
              </Typography>
            ) : (
              <Button
                sx={{ minHeight: 48 }}
                onClick={() => {
                  setSaved(false);
                  setChosen(draft);
                }}
              >
                Publish {draft.code}
              </Button>
            )}
          </CardContent>
        </Card>
      ))}
      {chosen && (
        <FieldsDialog
          title={`Publish ${chosen.code}`}
          submitLabel="Publish"
          fields={[]}
          summary={<Typography>{describe(chosen)}</Typography>}
          invalidate={['programme-drafts', school]}
          onClose={() => setChosen(null)}
          onSubmit={async (_values, intentId) => {
            await sendPublication(chosen.id, school, intentId);
            setSaved(true);
          }}
        />
      )}
    </Box>
  );
}

export default function ProgrammePublishingPage() {
  const auth = useAuth();
  const school = auth.getCurrentOrganizationId();
  if (!school) return <Alert severity="info">Select a school to continue.</Alert>;
  return (
    <Box sx={{ p: 2 }}>
      <Typography variant="h5" component="h1" sx={{ mb: 2 }}>
        Programme publishing
      </Typography>
      <Publishing key={school} school={school} me={auth.profile?.id} />
    </Box>
  );
}
