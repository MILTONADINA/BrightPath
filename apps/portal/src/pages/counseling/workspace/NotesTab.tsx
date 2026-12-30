/**
 * Notes tab (US-10.2). Version history, newest first, with author and time.
 * Notes are append-only: "Amend" writes a new version against the latest
 * version as its base, and the original wording stays in the history. There
 * is no edit-in-place and no delete.
 */
import { useRef, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { classifyCounselingError, newIntentId, counselingSaveText } from '@/lib/api/counseling-cases';
import { useAppendCaseNote, useCaseNotes } from '@/hooks/useCounselingCases';
import {
  CounselingDenied,
  CounselingEmpty,
  CounselingQueryState,
  CursorPagerControls,
} from '../CounselingStates';
import { TOUCH_TARGET, useCursorPager, useOnlineStatus } from '../counseling-states.shared';

const NOTE_MAX = 10000;

export default function NotesTab({ caseId }: { caseId: string }) {
  const online = useOnlineStatus();
  const pager = useCursorPager();
  const notes = useCaseNotes(caseId, pager.cursor);
  const append = useAppendCaseNote(caseId);
  const intentRef = useRef<string | null>(null);
  const [body, setBody] = useState('');

  const items = notes.data?.items ?? [];
  // Pages are newest first, so the first row of page one is the latest version.
  const latestVersion = pager.page === 1 ? (items[0]?.version ?? 0) : undefined;
  const failure = append.error ? classifyCounselingError(append.error) : null;
  if (failure?.kind === 'denied') return <CounselingDenied area="Case notes" />;

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!body.trim() || latestVersion === undefined) return;
    intentRef.current = intentRef.current ?? newIntentId();
    append.mutate(
      {
        input: { body: body.trim(), base_version: latestVersion },
        intentId: intentRef.current,
      },
      {
        onSuccess: () => {
          intentRef.current = null;
          setBody('');
        },
      }
    );
  };

  return (
    <CounselingQueryState query={notes} area="Case notes" online={online}>
      <Stack spacing={2}>
        <Stack component="form" spacing={1} onSubmit={onSubmit} aria-label="Add a note version">
          <TextField
            label={latestVersion ? 'Amend note (adds a new version)' : 'New note'}
            value={body}
            onChange={(e) => {
              intentRef.current = null;
              setBody(e.target.value);
            }}
            multiline
            minRows={3}
            slotProps={{ htmlInput: { maxLength: NOTE_MAX } }}
            helperText="Earlier versions are kept unchanged."
          />
          {failure ? (
            <Alert severity="error" role="alert">
              {failure.kind === 'conflict'
                ? 'The note changed since you opened it. Nothing was saved; reload the history and try again.'
                : counselingSaveText(append.error, 'The note could not be saved. Nothing was changed; please try again.')}
            </Alert>
          ) : null}
          <Button
            type="submit"
            variant="contained"
            disabled={!body.trim() || append.isPending || latestVersion === undefined}
            sx={{ ...TOUCH_TARGET, alignSelf: 'flex-start' }}
          >
            {latestVersion ? 'Save amendment' : 'Save note'}
          </Button>
        </Stack>
        <Divider />
        {items.length === 0 ? (
          <CounselingEmpty message="No notes yet." />
        ) : (
          <List aria-label="Note version history">
            {items.map((note) => (
              <ListItem key={note.id} sx={{ display: 'block', px: 0 }}>
                <Typography variant="subtitle2" component="p">
                  {`Version ${note.version} by ${note.author_principal_id.slice(0, 8)} on ${new Date(
                    note.created_at
                  ).toLocaleString()}`}
                </Typography>
                {note.prev_version_id ? (
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                    Amends version {note.version - 1}
                  </Typography>
                ) : null}
                <Typography sx={{ whiteSpace: 'pre-wrap', mt: 0.5 }}>{note.body}</Typography>
              </ListItem>
            ))}
          </List>
        )}
        <CursorPagerControls
          page={pager.page}
          nextCursor={notes.data?.next_cursor ?? null}
          onNext={pager.next}
          onBack={pager.back}
        />
      </Stack>
    </CounselingQueryState>
  );
}
