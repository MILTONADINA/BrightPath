/** Drafts, with publication by a second operator. A published draft offers no action. */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useAttemptIntent } from '@/components/boarding/custody/use-attempt-intent';
import { classifyCustodyError } from '@/components/boarding/custody/custody-request';
import { publishVariant, type VariantDraft, type VariantPublication } from '@/lib/api/schema-variants';
import { variantRefusal } from './variant-words';

export function VariantDraftList({
  drafts,
  publications,
  onPublished,
}: {
  drafts: VariantDraft[];
  publications: VariantPublication[];
  onPublished: () => void;
}) {
  const [decisionRef, setDecisionRef] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const attempt = useAttemptIntent();

  const publish = async (id: string) => {
    const ref = decisionRef.trim();
    if (!ref || busy) return;
    setBusy(id);
    setError(null);
    try {
      await publishVariant(id, ref, attempt.intentFor(`${id}:${ref}`));
      attempt.clear();
      onPublished();
    } catch (cause) {
      if (classifyCustodyError(cause).kind !== 'not_confirmed') attempt.clear();
      setError(variantRefusal(cause));
    } finally {
      setBusy(null);
    }
  };

  if (drafts.length === 0) return <Typography color="text.secondary">No drafts yet.</Typography>;
  return (
    <>
      <TextField fullWidth label="Decision reference for publication" value={decisionRef}
        inputProps={{ maxLength: 200 }} onChange={(e) => setDecisionRef(e.target.value)} />
      {error ? <Alert severity="error" role="alert">{error}</Alert> : null}
      <List disablePadding>
        {drafts.map((draft) => {
          const published = publications.some((p) => p.draft_id === draft.id);
          return (
            <ListItem key={draft.id} divider disableGutters sx={{ flexWrap: 'wrap', gap: 1 }}>
              <ListItemText
                primary={`${draft.name} (${draft.code} ${draft.version})`}
                secondary={`${draft.kind}, ${draft.availability}, from ${draft.effective_from.slice(0, 10)}. ${published ? 'Published.' : 'Draft.'}`}
              />
              {published ? null : (
                <Button onClick={() => void publish(draft.id)} disabled={!decisionRef.trim() || busy !== null} sx={{ minHeight: 48 }}>
                  Publish
                </Button>
              )}
            </ListItem>
          );
        })}
      </List>
    </>
  );
}
