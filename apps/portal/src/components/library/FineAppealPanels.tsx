/**
 * FR-006 file an appeal against a pending fine and decide an open appeal
 * (POST /library/fines/:id/appeals, /library/fine-appeals/:id/decision). A
 * reversal is the correction of a wrongly assessed fine: it appends a decision
 * and never edits the obligation.
 * Each filed appeal shows its window end date in the appeals list.
 * OPEN QUESTION (FR-006): an unappealed obligation does not carry its appeal
 * window end date, so this filing form cannot show "until the date shown".
 */
import { useEffect, useState, type FormEvent } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useLibraryIntent } from '@/hooks/useLibraryIntent';
import { useDecideLibraryFineAppeal, useFileLibraryFineAppeal } from '@/hooks/useLibraryFinesAppeals';
import { fineRefusalText, type LibraryFineAppeal } from '@/lib/api/library/fines-appeals';
import { classifyLibraryError } from '@/lib/api/library/library-request';
import { isReference } from './DeskBorrowerFields.helpers';
import { LibraryFailureMessage, LibraryNote, LibraryOutcome } from './LibraryViewStates';
import { LIBRARY_TARGET_SX } from './LibraryViewStates.helpers';

export function FileAppealPanel(props: { fineId: string | null; onAppeal: (appeal: LibraryFineAppeal) => void }) {
  const online = useOnlineStatus();
  const intent = useLibraryIntent();
  const mutation = useFileLibraryFineAppeal();
  const [fineId, setFineId] = useState('');
  const [reason, setReason] = useState('');
  const failure = mutation.error ? classifyLibraryError(mutation.error, online) : null;
  const ready = isReference(fineId) && reason.trim() !== '';
  useEffect(() => {
    if (props.fineId) setFineId(props.fineId);
  }, [props.fineId]);
  const edit = (set: (value: string) => void) => (value: string) => {
    intent.renew();
    mutation.reset();
    set(value);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    mutation.mutate(
      { fineId: fineId.trim(), reason: reason.trim(), intentId: intent.take() },
      { onSuccess: (appeal) => { intent.renew(); props.onAppeal(appeal); } },
    );
  };

  return (
    <Box component="section" aria-labelledby="fine-appeal-heading" sx={{ display: 'grid', gap: 2 }}>
      <Typography id="fine-appeal-heading" component="h2" variant="h6">
        Appeal a fine
      </Typography>
      <LibraryNote>A pending fine can be appealed within the school appeal window. The fine is then disputed until a reviewer decides.</LibraryNote>
      <Stack component="form" spacing={2} onSubmit={submit} noValidate>
        <TextField label="Fine reference" value={fineId} onChange={(e) => edit(setFineId)(e.target.value)} />
        <TextField label="Reason for the appeal" value={reason} onChange={(e) => edit(setReason)(e.target.value)} inputProps={{ maxLength: 500 }} multiline minRows={2} />
        <Button type="submit" variant="contained" sx={{ ...LIBRARY_TARGET_SX, alignSelf: 'flex-start' }} disabled={!online || !ready || mutation.isPending}>
          {mutation.isPending ? 'Filing appeal' : 'File appeal'}
        </Button>
      </Stack>
      {failure && (
        <LibraryFailureMessage
          failure={failure}
          copy={{
            conflict: 'This fine already has an appeal, or it is no longer pending. Nothing changed.',
            rejected: fineRefusalText(failure.code),
            notFound: 'We could not find that fine in your school.',
          }}
        />
      )}
    </Box>
  );
}

export function DecideAppealPanel(props: { appealId: string | null; onDecision: (appeal: LibraryFineAppeal) => void }) {
  const online = useOnlineStatus();
  const intent = useLibraryIntent();
  const mutation = useDecideLibraryFineAppeal();
  const [appealId, setAppealId] = useState('');
  const [outcome, setOutcome] = useState<'upheld' | 'reversed'>('upheld');
  const [reason, setReason] = useState('');
  const failure = mutation.error ? classifyLibraryError(mutation.error, online) : null;
  const sameAssessor = failure?.code === 'LIBRARY_APPEAL_SAME_ASSESSOR';
  const ready = isReference(appealId) && reason.trim() !== '';
  useEffect(() => {
    if (props.appealId) setAppealId(props.appealId);
  }, [props.appealId]);
  const edit = (set: (value: string) => void) => (value: string) => {
    intent.renew();
    mutation.reset();
    set(value);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    mutation.mutate(
      { appealId: appealId.trim(), outcome, reason: reason.trim(), intentId: intent.take() },
      { onSuccess: (appeal) => { intent.renew(); props.onDecision(appeal); } },
    );
  };

  return (
    <Box component="section" aria-labelledby="fine-decide-heading" sx={{ display: 'grid', gap: 2 }}>
      <Typography id="fine-decide-heading" component="h2" variant="h6">
        Decide an appeal
      </Typography>
      <LibraryNote>The person who assessed or appealed a fine cannot decide its appeal.</LibraryNote>
      <Stack component="form" spacing={2} onSubmit={submit} noValidate>
        <TextField label="Appeal reference" value={appealId} onChange={(e) => edit(setAppealId)(e.target.value)} />
        <TextField select label="Decision" value={outcome} onChange={(e) => edit((v) => setOutcome(v as 'upheld' | 'reversed'))(e.target.value)}>
          <MenuItem value="upheld">Uphold the fine</MenuItem>
          <MenuItem value="reversed">Reverse the fine</MenuItem>
        </TextField>
        <TextField label="Reason for the decision" value={reason} onChange={(e) => edit(setReason)(e.target.value)} inputProps={{ maxLength: 500 }} multiline minRows={2} />
        <Button type="submit" variant="contained" sx={{ ...LIBRARY_TARGET_SX, alignSelf: 'flex-start' }} disabled={!online || !ready || mutation.isPending}>
          {mutation.isPending ? 'Saving decision' : 'Save decision'}
        </Button>
      </Stack>
      {sameAssessor && (
        <LibraryOutcome tone="conflict" title="Another reviewer is needed">
          You assessed or appealed this fine, so someone else must decide the appeal.
        </LibraryOutcome>
      )}
      {failure && !sameAssessor && (
        <LibraryFailureMessage
          failure={failure}
          copy={{
            conflict: 'This appeal is no longer open. Nothing changed.',
            notFound: 'We could not find that appeal in your school.',
          }}
        />
      )}
    </Box>
  );
}
